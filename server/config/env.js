"use strict";
/* Loads and validates environment variables once. No secrets are hard-coded anywhere in the project. */
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const isProd = process.env.NODE_ENV === "production";

function required(name) {
  const v = process.env[name];
  if (!v || !String(v).trim())
    throw new Error(
      `Missing required environment variable ${name}. Copy server/.env.example to server/.env and fill it in.`,
    );
  return String(v).trim();
}
function secret(name) {
  const v = required(name);
  if (v.length < 32)
    throw new Error(`${name} must be at least 32 characters long.`);
  return v;
}

const env = {
  NODE_ENV: process.env.NODE_ENV || "development",
  isProd,
  isTest: process.env.NODE_ENV === "test",
  PORT: parseInt(process.env.PORT || "5000", 10),
  MONGODB_URI: required("MONGODB_URI"),
  JWT_SECRET: secret("JWT_SECRET"),
  ADMIN_JWT_SECRET: secret("ADMIN_JWT_SECRET"),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "7d",
  ADMIN_JWT_EXPIRES_IN: process.env.ADMIN_JWT_EXPIRES_IN || "8h",
  CLIENT_ORIGINS: (process.env.CLIENT_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  BCRYPT_ROUNDS: parseInt(process.env.BCRYPT_ROUNDS || "12", 10),
};
if (env.JWT_SECRET === env.ADMIN_JWT_SECRET)
  throw new Error("JWT_SECRET and ADMIN_JWT_SECRET must be different values.");

module.exports = env;
