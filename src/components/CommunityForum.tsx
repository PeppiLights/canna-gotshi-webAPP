import React, { useState, useEffect } from "react";
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  addDoc, 
  updateDoc, 
  doc, 
  onSnapshot, 
  writeBatch, 
  arrayUnion, 
  arrayRemove
} from "firebase/firestore";
import { signInAnonymously, onAuthStateChanged } from "firebase/auth";
import { db, auth, handleFirestoreError, OperationType } from "../firebase";
import { MessageSquare, Heart, Send, PlusCircle, Sparkles, Filter, AlertTriangle } from "lucide-react";
import { User } from "../types";

interface ForumPost {
  id: string;
  title: string;
  content: string;
  category: "grow_tips" | "strain_reviews" | "general";
  authorId: string;
  authorName: string;
  likesCount: number;
  likes: string[];
  commentsCount: number;
  createdAt: any;
}

interface ForumComment {
  id: string;
  postId: string;
  content: string;
  authorId: string;
  authorName: string;
  createdAt: any;
}

interface CommunityForumProps {
  user: User | null;
  onAddNotification: (title: string, message: string, type: "progress" | "task" | "reward") => void;
}

export default function CommunityForum({ user, onAddNotification }: CommunityForumProps) {
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [activeCategory, setActiveCategory] = useState<"all" | "grow_tips" | "strain_reviews" | "general">("all");
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [comments, setComments] = useState<ForumComment[]>([]);
  
  // Create post states
  const [isCreatingPost, setIsCreatingPost] = useState(false);
  const [newPostTitle, setNewPostTitle] = useState("");
  const [newPostContent, setNewPostContent] = useState("");
  const [newPostCategory, setNewPostCategory] = useState<"grow_tips" | "strain_reviews" | "general">("grow_tips");
  
  // Create comment state
  const [newCommentText, setNewCommentText] = useState("");
  const [loadingAction, setLoadingAction] = useState(false);
  const [firebaseConnected, setFirebaseConnected] = useState(false);

  // Authenticate anonymously or confirm auth
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setFirebaseConnected(true);
      } else {
        signInAnonymously(auth)
          .then(() => setFirebaseConnected(true))
          .catch((err) => {
            console.warn("Firebase Anonymous Auth restricted, using secure unauthenticated fallback:", err.message || err);
            setFirebaseConnected(true);
          });
      }
    });
    return () => unsubscribe();
  }, []);

  // Listen for posts
  useEffect(() => {
    if (!firebaseConnected) return;

    const postsRef = collection(db, "forum_posts");
    let q = query(postsRef, orderBy("createdAt", "desc"));

    if (activeCategory !== "all") {
      q = query(postsRef, where("category", "==", activeCategory), orderBy("createdAt", "desc"));
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const postsList: ForumPost[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        postsList.push({
          id: docSnap.id,
          ...data
        } as ForumPost);
      });
      setPosts(postsList);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "forum_posts");
    });

    return () => unsubscribe();
  }, [activeCategory, firebaseConnected]);

  // Listen for comments in expanded post
  useEffect(() => {
    if (!expandedPostId || !firebaseConnected) {
      setComments([]);
      return;
    }

    const commentsRef = collection(db, "forum_comments");
    const q = query(
      commentsRef, 
      where("postId", "==", expandedPostId), 
      orderBy("createdAt", "asc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const commentList: ForumComment[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        commentList.push({
          id: docSnap.id,
          ...data
        } as ForumComment);
      });
      setComments(commentList);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `forum_comments/${expandedPostId}`);
    });

    return () => unsubscribe();
  }, [expandedPostId, firebaseConnected]);

  // Handle post creation inside transaction batch/write
  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPostTitle.trim() || !newPostContent.trim() || !firebaseConnected) return;

    setLoadingAction(true);
    const authorName = user?.nickname || "Gast Züchter";
    const authorId = auth.currentUser?.uid || "unknown";

    try {
      const postsRef = collection(db, "forum_posts");
      const postDocId = "post-" + Math.random().toString(36).substring(2, 11);
      
      const newPostPayload = {
        id: postDocId,
        title: newPostTitle.trim(),
        content: newPostContent.trim(),
        category: newPostCategory,
        authorId,
        authorName,
        likesCount: 0,
        likes: [],
        commentsCount: 0,
        createdAt: new Date() // Server timestamp or standard date
      };

      // Write doc to firestore with predefined ID to respect security guards
      // We use addDoc or setDoc inside standard error wrapping
      const batch = writeBatch(db);
      const docRef = doc(db, "forum_posts", postDocId);
      batch.set(docRef, newPostPayload);
      await batch.commit();

      // Reset
      setNewPostTitle("");
      setNewPostContent("");
      setIsCreatingPost(false);
      onAddNotification(
        "Beitrag veröffentlicht", 
        `Dein Beitrag "${newPostTitle.substring(0, 15)}..." wurde erfolgreich in der Community geteilt!`, 
        "progress"
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, "forum_posts");
    } finally {
      setLoadingAction(false);
    }
  };

  // Upvote/Like toggle function
  const handleToggleLike = async (post: ForumPost) => {
    if (!firebaseConnected || !auth.currentUser) return;
    
    const userId = auth.currentUser.uid;
    const hasLiked = post.likes.includes(userId);
    const postRef = doc(db, "forum_posts", post.id);

    try {
      if (hasLiked) {
        await updateDoc(postRef, {
          likes: arrayRemove(userId),
          likesCount: post.likesCount - 1
        });
      } else {
        await updateDoc(postRef, {
          likes: arrayUnion(userId),
          likesCount: post.likesCount + 1
        });
        
        // Push notification of community award motivation if reaching likes levels
        if (post.likesCount + 1 === 1) {
          onAddNotification(
            "Community Anerkennung", 
            `Dein Beitrag "${post.title.substring(0, 15)}..." hat seinen ersten Applaus geerntet!`, 
            "reward"
          );
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `forum_posts/${post.id}`);
    }
  };

  // Comment submission inside transaction sync
  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim() || !expandedPostId || !firebaseConnected) return;

    setLoadingAction(true);
    const authorName = user?.nickname || "Gast Züchter";
    const authorId = auth.currentUser?.uid || "unknown";
    const commentDocId = "comment-" + Math.random().toString(36).substring(2, 11);

    try {
      const commentPayload = {
        id: commentDocId,
        postId: expandedPostId,
        content: newCommentText.trim(),
        authorId,
        authorName,
        createdAt: new Date()
      };

      const batch = writeBatch(db);
      
      // 1. Add comment
      const commentRef = doc(db, "forum_comments", commentDocId);
      batch.set(commentRef, commentPayload);

      // 2. Increment comment counter inside parent post
      const parentPost = posts.find((p) => p.id === expandedPostId);
      if (parentPost) {
        const postRef = doc(db, "forum_posts", expandedPostId);
        batch.update(postRef, {
          commentsCount: (parentPost.commentsCount || 0) + 1
        });
      }

      await batch.commit();
      setNewCommentText("");

      onAddNotification(
        "Kommentar verfasst", 
        "Du hast erfolgreich auf ein Thema im Forum geantwortet.", 
        "progress"
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, "forum_comments");
    } finally {
      setLoadingAction(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#161b22]/30 border border-gray-800 rounded-2xl overflow-hidden font-sans">
      
      {/* Forum Subheader */}
      <div className="p-4 bg-gray-950/60 border-b border-gray-850 flex flex-wrap justify-between items-center gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-lime-400 animate-pulse" />
          <span className="font-mono text-xs text-lime-400 font-extrabold tracking-wider uppercase">Canna°gotshi Forum</span>
        </div>
        
        <button
          onClick={() => setIsCreatingPost(!isCreatingPost)}
          className="px-3.5 py-1.5 bg-lime-400 hover:bg-lime-300 text-black text-xs font-black rounded-lg transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          Thema starten
        </button>
      </div>

      {/* Main Forum Split */}
      <div className="flex-1 flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-gray-850 h-[calc(100vh-420px)] min-h-[500px]">
        
        {/* Left Column: Categories and List */}
        <div className="md:w-3/5 flex flex-col h-full bg-[#0d1117]/40">
          
          {/* Category Filters Bar */}
          <div className="p-3 bg-[#0d1117] border-b border-gray-850 flex gap-1 overflow-x-auto text-xs font-mono">
            <button
              onClick={() => setActiveCategory("all")}
              className={`px-3 py-1 rounded-md border transition-all cursor-pointer whitespace-nowrap ${
                activeCategory === "all"
                  ? "bg-lime-400/10 border-lime-400/30 text-lime-400 font-bold"
                  : "bg-gray-905 border-transparent text-gray-400 hover:text-white"
              }`}
            >
              Alle Themen
            </button>
            <button
              onClick={() => setActiveCategory("grow_tips")}
              className={`px-3 py-1 rounded-md border transition-all cursor-pointer whitespace-nowrap ${
                activeCategory === "grow_tips"
                  ? "bg-lime-400/10 border-lime-400/30 text-lime-400 font-bold"
                  : "bg-gray-905 border-transparent text-gray-400 hover:text-white"
              }`}
            >
              🌱 Anbau-Tipps
            </button>
            <button
              onClick={() => setActiveCategory("strain_reviews")}
              className={`px-3 py-1 rounded-md border transition-all cursor-pointer whitespace-nowrap ${
                activeCategory === "strain_reviews"
                  ? "bg-lime-400/10 border-lime-400/30 text-lime-400 font-bold"
                  : "bg-gray-905 border-transparent text-gray-400 hover:text-white"
              }`}
            >
              🍁 Feedback-Sorten
            </button>
            <button
              onClick={() => setActiveCategory("general")}
              className={`px-3 py-1 rounded-md border transition-all cursor-pointer whitespace-nowrap ${
                activeCategory === "general"
                  ? "bg-lime-400/10 border-lime-400/30 text-lime-400 font-bold"
                  : "bg-gray-905 border-transparent text-gray-400 hover:text-white"
              }`}
            >
              💬 Allgemeines
            </button>
          </div>

          {/* Creation Form Overlay/Header */}
          {isCreatingPost && (
            <form onSubmit={handleCreatePost} className="p-4 bg-[#161b22] border-b border-gray-800 space-y-3.5 shadow-inner">
              <div className="flex justify-between items-center">
                <span className="text-xs font-black text-white">Neues Diskussionsthema erstellen</span>
                <button
                  type="button"
                  onClick={() => setIsCreatingPost(false)}
                  className="text-gray-400 hover:text-white text-xs cursor-pointer font-bold"
                >
                  Abbrechen
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    required
                    placeholder="Titel deines Beitrags..."
                    value={newPostTitle}
                    onChange={(e) => setNewPostTitle(e.target.value)}
                    className="w-full bg-[#0d1117] border border-gray-800 rounded-lg p-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-lime-450"
                  />
                </div>
                <div>
                  <select
                    value={newPostCategory}
                    onChange={(e) => setNewPostCategory(e.target.value as any)}
                    className="w-full bg-[#0d1117] border border-gray-800 rounded-lg p-2.5 text-xs text-white focus:outline-none focus:border-lime-450 font-mono"
                  >
                    <option value="grow_tips">🌱 Anbau-Tipps</option>
                    <option value="strain_reviews">🍁 Sortenbesprechung</option>
                    <option value="general">💬 Allgemeines</option>
                  </select>
                </div>
              </div>

              <textarea
                required
                rows={3}
                placeholder="Teile deine Erkenntnisse mit anderen Kultivitatoren... (zB. Deine NPK-Dosierung oder LED-Einstellungen)"
                value={newPostContent}
                onChange={(e) => setNewPostContent(e.target.value)}
                className="w-full bg-[#0d1117] border border-gray-800 rounded-lg p-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-lime-450 leading-relaxed"
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={loadingAction}
                  className="px-4 py-2 bg-lime-400 hover:bg-lime-300 disabled:bg-gray-850 text-black font-extrabold text-xs tracking-wider rounded-lg transition-all flex items-center gap-1.5 cursor-pointer shadow-md"
                >
                  {loadingAction ? (
                    <div className="w-3.5 h-3.5 border-1.5 border-black border-t-transparent rounded-full animate-spin" />
                  ) : (
                    "Sende Thema 🌿"
                  )}
                </button>
              </div>
            </form>
          )}

          {/* Posts List Scroll Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {posts.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center space-y-3">
                <MessageSquare className="w-10 h-10 text-gray-600 animate-pulse" />
                <div>
                  <p className="text-gray-400 font-bold text-xs font-mono">Keine Beiträge gefunden</p>
                  <p className="text-gray-500 text-[11px] mt-1">Sei der Erste, der hier ein neues Thema eröffnet!</p>
                </div>
              </div>
            ) : (
              posts.map((post) => {
                const isExpanded = expandedPostId === post.id;
                const dateString = post.createdAt ? new Date(post.createdAt.seconds * 1000).toLocaleDateString("de-DE", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit"
                }) : "Gerade eben";

                return (
                  <div
                    key={post.id}
                    onClick={() => setExpandedPostId(post.id)}
                    className={`p-4 bg-[#161b22]/50 border rounded-xl cursor-pointer hover:border-lime-500/40 transition-all ${
                      isExpanded 
                        ? "border-lime-400/40 bg-lime-500/[0.02]" 
                        : "border-gray-850"
                    }`}
                  >
                    <div className="flex justify-between items-start gap-4">
                      <span className={`text-[10px] font-mono uppercase bg-gray-950 px-2 py-0.5 rounded border ${
                        post.category === "grow_tips" 
                          ? "text-emerald-400 border-emerald-500/20" 
                          : post.category === "strain_reviews" 
                            ? "text-amber-400 border-amber-500/20" 
                            : "text-blue-400 border-blue-500/20"
                      }`}>
                        {post.category === "grow_tips" ? "🌱 Tipps" : post.category === "strain_reviews" ? "🍁 Sorte" : "💬 Talk"}
                      </span>
                      <span className="text-[10px] text-gray-500 font-mono">{dateString}</span>
                    </div>

                    <h4 className="mt-2 text-white font-black text-sm tracking-tight leading-snug">{post.title}</h4>
                    <p className="mt-1.5 text-xs text-gray-400 line-clamp-2 leading-relaxed">{post.content}</p>

                    <div className="mt-3.5 flex justify-between items-center text-[10.5px] font-semibold text-gray-500">
                      <div className="flex gap-1.5 items-center">
                        <span className="w-5 h-5 flex items-center justify-center bg-lime-400/5 border border-lime-500/10 rounded-full text-lime-400 font-bold text-[9px] font-mono">
                          {post.authorName.charAt(0).toUpperCase()}
                        </span>
                        <span className="text-gray-350">{post.authorName}</span>
                      </div>

                      <div className="flex gap-4">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleLike(post);
                          }}
                          className={`flex items-center gap-1 cursor-pointer transition-colors ${
                            post.likes.includes(auth.currentUser?.uid || "") 
                              ? "text-red-400" 
                              : "hover:text-white"
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${post.likes.includes(auth.currentUser?.uid || "") ? "fill-current" : ""}`} />
                          <span className="font-mono text-xs">{post.likesCount}</span>
                        </button>
                        <div className="flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span className="font-mono text-xs">{post.commentsCount}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

        </div>

        {/* Right Column: Expanded Discussion Context */}
        <div className="md:w-2/5 flex flex-col h-full bg-[#0d1117]/20">
          
          {expandedPostId ? (
            (() => {
              const activePost = posts.find((p) => p.id === expandedPostId);
              if (!activePost) return null;

              const activePostDate = activePost.createdAt ? new Date(activePost.createdAt.seconds * 1000).toLocaleDateString("de-DE", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric"
              }) : "Gerade eben";

              return (
                <div className="flex flex-col h-full">
                  
                  {/* Expanded Author Profile/Heading */}
                  <div className="p-4 bg-gray-950/60 border-b border-gray-850">
                    <span className="text-[10px] font-mono uppercase bg-lime-500/10 text-lime-400 border border-lime-500/20 px-2.5 py-0.5 rounded font-extrabold w-fit block mb-2 text-center">
                      Thema geöffnet
                    </span>
                    <h3 className="text-white font-black text-lg tracking-tight leading-snug">{activePost.title}</h3>
                    <div className="mt-3 flex items-center justify-between text-[11px] font-mono text-gray-400">
                      <span className="font-bold text-gray-300 flex items-center gap-1.5">
                        <span className="w-5.5 h-5.5 flex items-center justify-center bg-lime-500/10 text-lime-400 font-bold border border-lime-500/15 rounded-full font-sans text-xs">
                          {activePost.authorName.charAt(0).toUpperCase()}
                        </span>
                        {activePost.authorName}
                      </span>
                      <span>{activePostDate}</span>
                    </div>

                    <div className="mt-4 bg-gray-950/40 p-3.5 rounded-xl border border-gray-850/80 leading-relaxed text-xs text-gray-300 font-sans whitespace-pre-line">
                      {activePost.content}
                    </div>
                  </div>

                  {/* Comments Sub-feed */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    <span className="block text-[10px] tracking-wider uppercase font-mono font-bold text-gray-500 mb-2">
                      Diskussion ({comments.length} Antworten)
                    </span>

                    {comments.length === 0 ? (
                      <p className="text-center py-6 text-xs text-gray-500 font-mono">Keine Antworten vorhanden. Schreibe die erste!</p>
                    ) : (
                      comments.map((comm) => {
                        const commDate = comm.createdAt ? new Date(comm.createdAt.seconds * 1000).toLocaleTimeString("de-DE", {
                          hour: "2-digit",
                          minute: "2-digit"
                        }) : "Gerade eben";

                        return (
                          <div key={comm.id} className="p-3 bg-gray-900/40 border border-gray-850 rounded-xl space-y-1.5">
                            <div className="flex justify-between items-center text-[10px] font-mono text-gray-400 font-semibold border-b border-gray-850/50 pb-1">
                              <span className="text-lime-400 font-bold flex items-center gap-1">
                                <span className="w-4 h-4 flex items-center justify-center bg-gray-950 text-gray-400 font-bold rounded-full font-sans text-[9px]">
                                  {comm.authorName.charAt(0).toUpperCase()}
                                </span>
                                {comm.authorName}
                              </span>
                              <span>{commDate}</span>
                            </div>
                            <p className="text-xs text-gray-350 leading-relaxed font-sans">{comm.content}</p>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Comments Input Box */}
                  <form onSubmit={handleAddComment} className="p-4 bg-gray-950/60 border-t border-gray-850 flex gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Antwort verfassen..."
                      value={newCommentText}
                      onChange={(e) => setNewCommentText(e.target.value)}
                      className="flex-1 bg-[#0d1117] border border-gray-850 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-lime-500 font-mono"
                    />
                    <button
                      type="submit"
                      disabled={loadingAction}
                      className="p-2.5 bg-lime-400 hover:bg-lime-300 text-black rounded-xl transition-all cursor-pointer shadow-md flex items-center justify-center"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>

                </div>
              );
            })()
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center space-y-3">
              <MessageSquare className="w-10 h-10 text-gray-700 animate-bounce" />
              <div>
                <p className="text-gray-400 font-bold text-xs font-mono">Kein Thema ausgewählt</p>
                <p className="text-gray-500 text-[11px] max-w-xs leading-normal mt-1">
                  Wähle links ein Thema aus der Liste aus, um die Beiträge anderer Züchter zu lesen und zu beantworten.
                </p>
              </div>
            </div>
          )}

        </div>

      </div>

    </div>
  );
}
