// Only reuse the app session while the validated OIDC result remains current.
export function reuseSession(req, res, next) {
  if (req.session.login?.expiresAt > Date.now()) return res.redirect('/');
  delete req.session.login;
  return next();
}
