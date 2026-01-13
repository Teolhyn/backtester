import { defineMiddleware } from "astro:middleware";

export const onRequest = defineMiddleware(async (context, next) => {
  console.log("Middleware checking:", context.url.pathname);

  // Skip auth check for public pages and static assets
  if (
    context.url.pathname === "/" ||
    context.url.pathname === "/login" ||
    context.url.pathname === "/signup" ||
    context.url.pathname.startsWith("/api/") ||
    context.url.pathname.startsWith("/_")
  ) {
    return next();
  }

  // Protected routes that require authentication
  const protectedRoutes = ["/app", "/subscription"];

  if (protectedRoutes.includes(context.url.pathname)) {
    try {
      const response = await fetch("http://localhost:3000/api/auth/get-session", {
        headers: {
          cookie: context.request.headers.get("cookie") || "",
        },
      });

      console.log("Auth response status:", response.status);

      if (response.ok) {
        const sessionData = await response.json();
        console.log("Session data:", sessionData);

        if (sessionData && sessionData.user) {
          // User is authenticated
          context.locals.user = sessionData.user;
          context.locals.session = sessionData.session;
          return next();
        }
      }
    } catch (error) {
      console.error("Auth check failed:", error);
    }

    // Not authenticated - redirect to login with return path
    console.log("Redirecting to /login - no valid session");
    const redirectUrl = `/login?redirect=${encodeURIComponent(context.url.pathname)}`;
    return context.redirect(redirectUrl);
  }

  return next();
});
