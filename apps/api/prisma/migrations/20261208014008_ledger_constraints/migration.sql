-- Defence in depth: the application already prevents these, but the database
-- refuses them too, so a bug can never create money or an overdraft.
ALTER TABLE "Account" ADD CONSTRAINT "account_balance_non_negative" CHECK ("balanceMinor" >= 0);
ALTER TABLE "Transfer" ADD CONSTRAINT "transfer_amount_positive" CHECK ("amountMinor" > 0);
ALTER TABLE "Transfer" ADD CONSTRAINT "transfer_different_accounts" CHECK ("fromAccountId" <> "toAccountId");
ALTER TABLE "Transaction" ADD CONSTRAINT "transaction_amount_non_zero" CHECK ("amountMinor" <> 0);
ALTER TABLE "Loan" ADD CONSTRAINT "loan_outstanding_in_range" CHECK ("outstandingMinor" >= 0 AND "outstandingMinor" <= "principalMinor");

-- A pending transaction has not settled yet, and a reversed one records when
-- that happened.
ALTER TABLE "Transaction" ADD CONSTRAINT "transaction_pending_not_settled"
  CHECK ("status" <> 'PENDING' OR "settledAt" IS NULL);
ALTER TABLE "Transaction" ADD CONSTRAINT "transaction_reversed_has_settled_at"
  CHECK ("status" <> 'REVERSED' OR "settledAt" IS NOT NULL);