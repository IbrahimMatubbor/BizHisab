# Security Specification — হিসাবখাতা (HisabKhata)

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`products`, `customers`, `invoices`, `expenses`) belongs exclusively to `userId` (`request.auth.uid == userId` and `email_verified == true`).
2. `ownerId` must equal `request.auth.uid` on creation and is strictly immutable on updates.
3. `createdAt` must equal `request.time` on creation and is immutable on updates. `updatedAt` must equal `request.time` on both create and update.
4. No shadow/ghost fields are allowed (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update).
5. Invoice line items are strictly bounded (`1..30` items) with map & type checks on the first item.
6. Once an invoice reaches `status == 'paid'`, its financial fields and status are locked from further client mutations.
7. All document IDs (`userId`, `productId`, `customerId`, `invoiceId`, `expenseId`) must satisfy `isValidId(id)` (`<= 128` chars, `^[a-zA-Z0-9_\-]+$`).
8. Every `allow list` rule enforces `resource.data.ownerId == request.auth.uid` directly in Firestore rules.
9. Personally Identifiable Information (`phone`, `address`, customer details) is strictly isolated to the owning user (`isOwner(userId)`). No blanket `isSignedIn()` reads exist.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-Tenant Read**: User A reads `/users/userB/customers/c1`.
2. **Cross-Tenant List**: User A lists `/users/userB/invoices` with no ownership match.
3. **Owner Spoofing**: User A creates `/users/userA/products/p1` with `ownerId: "userB"`.
4. **Unverified Email Write**: Authenticated user with `email_verified: false` creates `/users/userA/expenses/e1`.
5. **Shadow / Ghost Field**: User A creates a customer with extra field `isAdmin: true`.
6. **Client Timestamp Forgery**: User A creates an expense with `createdAt` set to a past timestamp instead of `request.time`.
7. **Immutable Field Tamper**: User A updates `/users/userA/products/p1` changing `ownerId` or `createdAt`.
8. **ID Poisoning**: User A writes to `/users/userA/products/<150-char-junk-id>`.
9. **Oversized String**: User A creates a product with `name` of 500 characters (`> 120`).
10. **Negative Price / Stock**: User A creates a product with `sellPrice: -10` or `stock: -5`.
11. **Unbounded Invoice Items Array**: User A creates an invoice with 31 items (`> 30`) or 0 items (`< 1`).
12. **Terminal State Violation**: User A updates an invoice whose `status` is already `'paid'` to change `paidAmount` or `status: 'unpaid'`.
