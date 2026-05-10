/**
 * /xtream/* — Xtream Codes API proxy
 *
 * iOS/tvOS/Android call this path with the Xtream player_api.php convention.
 * The Bridge decrypts the real Xtream credentials from the DB and proxies
 * the request to the vendor's actual IPTV server.
 * Clients never see the real server URL or Xtream credentials.
 */
const express = require('express');
const axios = require('axios');
const verifyToken = require('../middleware/verifyToken');
const UserModel = require('../models/user');
const CryptoService = require('../services/crypto');
const logger = require('../utils/logger');
const { ApiError, Errors } = require('../utils/errors');

const router = express.Router();

// All /xtream routes require a valid token
router.use(verifyToken);

/**
 * GET /xtream/player_api.php
 * Proxies the Xtream player_api.php call to the real server.
 * Query param `action` is forwarded (get_live_categories, get_live_streams, etc.)
 */
router.get('/player_api.php', async (req, res, next) => {
  try {
    const user = await UserModel.findById(req.userId);
    if (!user) return next(Errors.INVALID_TOKEN);

    const { xtreamUrl, xtreamUsername, xtreamPassword } = user;
    if (!xtreamUrl || !xtreamUsername || !xtreamPassword) {
      return next(new ApiError(503, 'NO_XTREAM_CONFIG', 'Account not configured'));
    }

    // Decrypt real Xtream credentials (stored as "iv:encrypted:authTag")
    const realUrl      = CryptoService.decryptFromString(xtreamUrl);
    const realUsername = CryptoService.decryptFromString(xtreamUsername);
    const realPassword = CryptoService.decryptFromString(xtreamPassword);

    const baseUrl = realUrl.replace(/\/$/, '');
    const { action, category_id, stream_id, vod_id, series_id } = req.query;

    const params = { username: realUsername, password: realPassword };
    if (action)      params.action      = action;
    if (category_id) params.category_id = category_id;
    if (stream_id)   params.stream_id   = stream_id;
    if (vod_id)      params.vod_id      = vod_id;
    if (series_id)   params.series_id   = series_id;

    const response = await axios.get(`${baseUrl}/player_api.php`, {
      params,
      timeout: 10000,
    });

    return res.status(200).json(response.data);
  } catch (error) {
    logger.error(`Xtream proxy error: ${error.message}`);
    return next(new ApiError(502, 'XTREAM_PROXY_ERROR', 'Failed to reach IPTV server'));
  }
});

/**
 * GET /xtream/live/:username/:password/:streamId.ts
 * Redirects to the real stream URL (client follows the redirect).
 * Username/password in path are the Nelo credentials, not exposed to real server.
 */
router.get('/live/:u/:p/:streamId', async (req, res, next) => {
  try {
    const user = await UserModel.findById(req.userId);
    if (!user) return next(Errors.INVALID_TOKEN);

    const { xtreamUrl, xtreamUsername, xtreamPassword } = user;
    const realUrl      = CryptoService.decryptFromString(xtreamUrl);
    const realUsername = CryptoService.decryptFromString(xtreamUsername);
    const realPassword = CryptoService.decryptFromString(xtreamPassword);

    const { streamId } = req.params;
    const ext = streamId.includes('.') ? '' : '.ts';
    const streamUrl = `${realUrl.replace(/\/$/, '')}/live/${realUsername}/${realPassword}/${streamId}${ext}`;

    return res.redirect(302, streamUrl);
  } catch (error) {
    logger.error(`Stream redirect error: ${error.message}`);
    return next(new ApiError(502, 'STREAM_ERROR', 'Failed to resolve stream URL'));
  }
});

module.exports = router;
