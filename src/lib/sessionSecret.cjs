function requireSessionSecret() {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret || secret.length < 32) {
    throw new Error("Tetapkan SESSION_SECRET acak dengan minimal 32 karakter.");
  }
  return secret;
}

module.exports = { requireSessionSecret };
