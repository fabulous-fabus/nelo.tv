#!/usr/bin/env node

/**
 * Demo: HmacService and XtreamService Integration
 *
 * This demo shows how to:
 * 1. Generate HMAC-signed URLs with 4-hour validity
 * 2. Verify signatures for stream access
 * 3. Generate stream URLs via Xtream proxy
 */

const HmacService = require('./hmac');
const XtreamService = require('./xtream');

console.log('\n============================================');
console.log('HMAC URL Signing & Xtream Proxy Service Demo');
console.log('============================================\n');

// ============================================
// Demo 1: Generate Signed URL
// ============================================
console.log('Demo 1: Generate HMAC-Signed URL\n');

const baseUrl = 'http://nelo.tv/api/stream/play';
const channelId = 'sports-hd-001';
const userId = 'user-12345';

console.log('Input Parameters:');
console.log(`  Base URL:    ${baseUrl}`);
console.log(`  Channel ID:  ${channelId}`);
console.log(`  User ID:     ${userId}`);
console.log(`  Expires in:  14400 seconds (4 hours)\n`);

const signedUrl = HmacService.generateSignedUrl(baseUrl, channelId, userId);

console.log('Generated Signed URL:');
console.log(`  ${signedUrl}\n`);

// Extract and display parameters
const urlObj = new URL(signedUrl);
console.log('URL Parameters:');
console.log(`  channel: ${urlObj.searchParams.get('channel')}`);
console.log(`  user:    ${urlObj.searchParams.get('user')}`);
console.log(`  sig:     ${urlObj.searchParams.get('sig').substring(0, 20)}...`);
console.log(`  exp:     ${urlObj.searchParams.get('exp')}`);

// Calculate human-readable expiration
const expTimestamp = parseInt(urlObj.searchParams.get('exp'), 10);
const expDate = new Date(expTimestamp * 1000);
console.log(`  exp (readable): ${expDate.toISOString()}\n`);

// ============================================
// Demo 2: Verify Signed URL
// ============================================
console.log('Demo 2: Verify HMAC Signature\n');

const sig = urlObj.searchParams.get('sig');
const exp = parseInt(urlObj.searchParams.get('exp'), 10);

console.log('Verifying the generated signature...');
const isValid = HmacService.verifySignature(channelId, userId, sig, exp);

console.log(`  Valid: ${isValid}`);
console.log(`  Status: ${isValid ? '✓ PASS' : '✗ FAIL'}\n`);

// Demo invalid signature
console.log('Attempting to verify with tampered signature...');
const tamperedSig = sig.substring(0, -5) + '00000';
const isTamperedValid = HmacService.verifySignature(channelId, userId, tamperedSig, exp);

console.log(`  Tampered Signature: ${tamperedSig.substring(0, 20)}...`);
console.log(`  Valid: ${isTamperedValid}`);
console.log(`  Status: ${!isTamperedValid ? '✓ Correctly Rejected' : '✗ ERROR'}\n`);

// ============================================
// Demo 3: Xtream Stream URL Generation
// ============================================
console.log('Demo 3: Generate Xtream Stream URL\n');

const xtreamUrl = 'http://xtream.example.com:8000';
const xtreamUsername = 'demo_user';
const xtreamPassword = 'demo_pass';
const streamId = '12345';

console.log('Input Parameters:');
console.log(`  Xtream URL:       ${xtreamUrl}`);
console.log(`  Xtream Username:  ${xtreamUsername}`);
console.log(`  Xtream Password:  ${xtreamPassword}`);
console.log(`  Stream ID:        ${streamId}\n`);

const streamUrl = XtreamService.getStreamUrl(
  xtreamUrl,
  xtreamUsername,
  xtreamPassword,
  streamId
);

console.log('Generated Stream URL:');
console.log(`  ${streamUrl}\n`);

// ============================================
// Demo 4: Integration - Sign Stream URL
// ============================================
console.log('Demo 4: Integration - Sign Stream URL with HMAC\n');

const signedStreamUrl = HmacService.generateSignedUrl(
  streamUrl,
  channelId,
  userId,
  3600 // 1 hour expiration for demo
);

console.log('Signed Stream URL:');
console.log(`  ${signedStreamUrl}\n`);

// ============================================
// Demo 5: API Response Example
// ============================================
console.log('Demo 5: Complete API Response Example\n');

const apiResponse = {
  success: true,
  data: {
    streamId: '12345',
    channelName: 'Sports HD',
    streamUrl: streamUrl,
    signedUrl: signedStreamUrl,
    expiresAt: new Date(expTimestamp * 1000).toISOString(),
    ttl: 14400, // seconds
  },
  message: 'Stream URL generated successfully',
};

console.log('API Response:');
console.log(JSON.stringify(apiResponse, null, 2));

// ============================================
// Summary
// ============================================
console.log('\n============================================');
console.log('Summary');
console.log('============================================\n');

console.log('✓ HMAC URL Signing:');
console.log('  - URLs are signed with HMAC-SHA256');
console.log('  - Default validity: 4 hours (14400 seconds)');
console.log('  - Verification uses constant-time comparison\n');

console.log('✓ Xtream Proxy:');
console.log('  - Stream URLs generated from Xtream credentials');
console.log('  - Format: {xtreamUrl}/live/{username}/{password}/{streamId}.ts');
console.log('  - No API call needed for URL generation\n');

console.log('✓ Integration:');
console.log('  - Stream URLs can be wrapped with HMAC signatures');
console.log('  - Client receives both URL and expiration time');
console.log('  - Server can verify signature before streaming\n');
