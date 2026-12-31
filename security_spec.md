# Security Specification — ProctorQuiz

## 1. Data Invariants
1. **Default Deny**: All unspecified paths deny read and write access.
2. **Admin Verification**: Administrator access requires either a verified email matching one of the bootstrapped admin emails (`abbasrohail106@gmail.com` or `sabbasi782@gmail.com`, with `email_verified == true`) or an existing document at `/admins/{request.auth.uid}`.
3. **Immutable Attempts**: Once a `QuizAttempt` document is created, it cannot be updated by anyone (including the student who submitted it). This prevents post-submission tampering with `score` or changing `submittedReason` from `tab_switched_or_minimized` to `manual`.
4. **Attempt Ownership & PII Isolation**: Students may only `get` or `list` their own attempts (`existing().studentUid == request.auth.uid`). Only verified admins can list all student attempts or view other students' email addresses.
5. **Quiz Referential Integrity**: Creating an attempt requires the referenced `quizId` document to exist in `/quizzes/{quizId}`.
6. **Strict Schema & Bounds**: Every document enforces exact `keys().hasAll(...) && keys().hasOnly(...)`, `.size()` limits on every string/list/map, `isValidId()` on document IDs, and `request.time` on server timestamps.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing (Student UID)**: Student A submits an attempt with `studentUid: "studentB_uid"`. Expected: `PERMISSION_DENIED`.
2. **Email Spoofing (Unverified Admin)**: Attacker with `email: "abbasrohail106@gmail.com"` and `email_verified: false` tries to list all attempts. Expected: `PERMISSION_DENIED`.
3. **Student Email Forgery**: Student submits an attempt with `studentEmail: "someoneelse@university.edu"`. Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Student submits an attempt with an extra ghost field `isVerified: true`. Expected: `PERMISSION_DENIED`.
5. **Reason Forgery / Invalid Enum**: Student submits an attempt with `submittedReason: "bypass"`. Expected: `PERMISSION_DENIED`.
6. **Post-Submit Tampering**: Student attempts to `updateDoc` their attempt to change `submittedReason` from `"tab_switched_or_minimized"` to `"manual"`. Expected: `PERMISSION_DENIED`.
7. **Orphaned Attempt**: Student submits an attempt referencing non-existent `quizId: "fake_quiz_999"`. Expected: `PERMISSION_DENIED`.
8. **Score Overflow**: Student submits an attempt with `score: 999` and `totalQuestions: 5`. Expected: `PERMISSION_DENIED`.
9. **Resource Poisoning (Oversized ID)**: Attacker attempts to create an attempt with a 200-character ID or invalid characters (`../hack`). Expected: `PERMISSION_DENIED`.
10. **PII Cross-Student Read**: Student A queries `attempts` for Student B's email or runs an unfiltered `list` on `/attempts`. Expected: `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Student submits an attempt with a backdated `submittedAt` timestamp instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
12. **Self-Promotion to Admin**: Student tries to write `/admins/{theirUid}` or create/delete a quiz. Expected: `PERMISSION_DENIED`.
