-- Enable RLS on all backoffice schema tables
ALTER TABLE backoffice.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE backoffice.vendor_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE backoffice.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE backoffice.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE backoffice.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE backoffice.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE backoffice.ip_blocks ENABLE ROW LEVEL SECURITY;

-- Set session variable for vendor context
SET app.settings.current_vendor_id = '';

-- Vendors can only see their own records
CREATE POLICY vendors_isolation ON backoffice.vendors
  FOR ALL
  USING (id = current_setting('app.settings.current_vendor_id')::TEXT);

CREATE POLICY clients_vendor_isolation ON backoffice.clients
  FOR ALL
  USING (vendorId = current_setting('app.settings.current_vendor_id')::TEXT);

CREATE POLICY subscriptions_vendor_isolation ON backoffice.subscriptions
  FOR ALL
  USING (vendorId = current_setting('app.settings.current_vendor_id')::TEXT);

CREATE POLICY payments_vendor_isolation ON backoffice.payments
  FOR ALL
  USING (vendorId = current_setting('app.settings.current_vendor_id')::TEXT);

CREATE POLICY audit_logs_vendor_isolation ON backoffice.audit_logs
  FOR ALL
  USING (vendorId = current_setting('app.settings.current_vendor_id')::TEXT);

CREATE POLICY vendor_settings_isolation ON backoffice.vendor_settings
  FOR ALL
  USING (vendorId = current_setting('app.settings.current_vendor_id')::TEXT);

-- IpBlock is global (not vendor-scoped) but still needs RLS for consistency
CREATE POLICY ip_block_public ON backoffice.ip_blocks
  FOR ALL
  USING (true);
