import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import supabase from "../config/supabase.js";
import { authUserCache } from "../utils/cache.js";

dotenv.config();

// Newest columns first: until migrations 004 / 003 are run those columns are
// missing, so fall back to the next shorter select instead of failing.
const AUTH_SELECTS = [
  "id, role, password_changed_at, is_active",
  "id, role, password_changed_at",
  "id, role",
];

// null when the account no longer exists
const loadAuthUser = async (id) => {
  for (const fields of AUTH_SELECTS) {
    const { data, error } = await supabase
      .from("users")
      .select(fields)
      .eq("id", id)
      .maybeSingle();
    if (!error) return data;
    if (!/password_changed_at|is_active/.test(error.message)) {
      throw new Error(error.message);
    }
  }
  throw new Error("Could not load account");
};

const auth = async (req, res, next) => {
  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "No token provided" });
  }

  const token = header.split(" ")[1];

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }

  // Re-check the account on every request so deleted or disabled users lose
  // access and role changes take effect without waiting for token expiry.
  // The lookup is cached briefly; admin writes to a user drop its entry.
  let user;
  try {
    user = await authUserCache.wrap(String(decoded.id), () =>
      loadAuthUser(decoded.id),
    );
  } catch (err) {
    // Express 4 does not catch rejections from async middleware
    return res.status(500).json({ error: "Could not verify account" });
  }
  if (!user) {
    return res.status(401).json({ error: "Account no longer exists" });
  }

  if (user.is_active === false) {
    // 401 so the app signs out; signing in again shows the same message
    return res.status(401).json({
      error: "Your account has been disabled. Please contact your admin.",
      code: "ACCOUNT_DISABLED",
    });
  }

  // A token issued before the last password change is no longer valid.
  // iat is in whole seconds, so compare at that precision.
  if (user.password_changed_at && decoded.iat) {
    const changedAt = Math.floor(
      new Date(user.password_changed_at).getTime() / 1000,
    );
    if (decoded.iat < changedAt) {
      return res
        .status(401)
        .json({ error: "Password was changed. Please sign in again." });
    }
  }

  req.user = { ...decoded, role: user.role };
  next();
};

// Full admin only: team management, passwords, location, travel, payments
export const adminOnly = (req, res, next) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({ error: "Admin access only" });
  }
  next();
};

// Admin or sub-admin: claims, salary and attendance review
export const staffOnly = (req, res, next) => {
  if (req.user.role !== "admin" && req.user.role !== "subadmin") {
    return res.status(403).json({ error: "Admin access only" });
  }
  next();
};

export default auth;
