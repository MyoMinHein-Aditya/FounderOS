export function getToken() {
  return localStorage.getItem("token");
}

export function setToken(token) {
  localStorage.setItem("token", token);
}

export function clearToken() {
  localStorage.removeItem("token");
}

export function homeFor(role) {
  return role === "investor" ? "/investor" : "/dashboard";
}

// Accounts created before roles existed have no role and are founders.
export function roleOf(user) {
  return user?.role === "investor" ? "investor" : "founder";
}

// A full page load, so no cached data from this account survives for the next one.
export function logout() {
  clearToken();
  window.location.href = "/";
}
