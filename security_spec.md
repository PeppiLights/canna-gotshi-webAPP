# Security Specification & Threat Model (TDD)
## 1. Data Invariants
- **Forum Post Integrity**: An author can modify only their own post's `title` or `content`. High-fives/likes can only change the `likes` list and `likesCount`. No player can change another player's post authorUID or claim another post.
- **Timestamp Integrity**: All document creation writes (`createdAt`) must exactly align with `request.time`. Cheat timestamps spoofed from client devices are rejected.
- **PII Isolation**: Notifications belonging to standard user `X` can never be queried or read by user `Y`.
- **Key Whitelisting**: Updates to posts must match one of the explicit action-based paths: self-content change, high-five payload, or comment increment.

## 2. The "Dirty Dozen" Malicious Payloads

| ID | Targeted Entity | Attack Objective | Expected Security Result |
|----|-----------------|---|---|
| P1 | `forum_posts` | Spoofer: Create a post setting `authorId` to a victim's ID. | `PERMISSION_DENIED` |
| P2 | `forum_posts` | Spoof Timestamp: Set `createdAt` to a manual date in the future. | `PERMISSION_DENIED` |
| P3 | `forum_posts` | Shadow Key Infection: Inject `adminPrivilege = true` during post creation. | `PERMISSION_DENIED` |
| P4 | `forum_posts` | Cross-Player Edit: Update another grower's post text content. | `PERMISSION_DENIED` |
| P5 | `forum_posts` | Rate Hack: Increment `likesCount` by 100 without modifying the matching `likes` list. | `PERMISSION_DENIED` |
| P6 | `forum_comments`| Hijack Comment: Post a reply setting `authorId` to another user's UID. | `PERMISSION_DENIED` |
| P7 | `forum_comments`| Backdated Response: Backdate the reply's `createdAt` timestamp. | `PERMISSION_DENIED` |
| P8 | `forum_comments`| Toxic Delete: Delete another user's comment. | `PERMISSION_DENIED` |
| P9 | `notifications` | Cross-PII Snoop: Query someone else's player notifications. | `PERMISSION_DENIED` |
| P10| `notifications` | Global Notification Poisoning: Post a notification with `userId = "global"` as a non-authenticated user. | `PERMISSION_DENIED` |
| P11| `notifications` | System Spoofing: Force `isRead = false` status rollback on someone else's notifications.| `PERMISSION_DENIED` |
| P12| `forum_posts` | Oversized Poison ID: Write a document with an ID exceeding 128 characters containing special symbols. | `PERMISSION_DENIED` |

## 3. Test Runner Design
The validation matches the expected policies in `/firestore.rules` and guarantees our rules throw authorization errors on all improper inputs.
