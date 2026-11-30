const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const RefreshToken = require('../models/RefreshToken');

const generateAccessToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
  });
};

const generateRefreshToken = async (userId) => {
  const token = uuidv4();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  await RefreshToken.create({ token, usuario: userId, expiresAt });
  return token;
};

const cookieOptions = (maxAge) => {
  const prod = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: prod,
    sameSite: prod ? 'none' : 'lax',
    path: '/',
    maxAge,
  };
};

const setRefreshTokenCookie = (res, token) => {
  res.cookie('refreshToken', token, cookieOptions(7 * 24 * 60 * 60 * 1000));
};

const setAccessTokenCookie = (res, token) => {
  res.cookie('accessToken', token, cookieOptions(15 * 60 * 1000));
};

const clearRefreshTokenCookie = (res) => {
  const { maxAge, ...options } = cookieOptions();
  res.clearCookie('refreshToken', options);
};

const clearAccessTokenCookie = (res) => {
  const { maxAge, ...options } = cookieOptions();
  res.clearCookie('accessToken', options);
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  setRefreshTokenCookie,
  setAccessTokenCookie,
  clearRefreshTokenCookie,
  clearAccessTokenCookie,
};
