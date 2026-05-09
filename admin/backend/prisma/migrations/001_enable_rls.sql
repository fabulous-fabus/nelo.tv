-- Enable RLS on all admin tables
ALTER TABLE admin.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin.saas_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin.vendor_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin.saas_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin.promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Admin schema: single admin, allow all access (no multi-tenant isolation needed)
-- Policies grant full access to the application role

CREATE POLICY admin_users_policy ON admin.admin_users
  USING (true)
  WITH CHECK (true);

CREATE POLICY saas_plans_policy ON admin.saas_plans
  USING (true)
  WITH CHECK (true);

CREATE POLICY vendor_subscriptions_policy ON admin.vendor_subscriptions
  USING (true)
  WITH CHECK (true);

CREATE POLICY saas_payments_policy ON admin.saas_payments
  USING (true)
  WITH CHECK (true);

CREATE POLICY promo_codes_policy ON admin.promo_codes
  USING (true)
  WITH CHECK (true);

CREATE POLICY admin_audit_logs_policy ON admin.admin_audit_logs
  USING (true)
  WITH CHECK (true);
