import { Navigate, useLocation } from "react-router-dom";
import { useData } from "@/contexts/DataContext";
import { postAuthRoute } from "@/lib/auth/postAuthRouting";

/** True quando ainda precisamos navegar para o destino pós-auth. */
export function shouldNavigatePostAuth(
  pathname: string,
  destination: string
): boolean {
  return pathname !== destination;
}

/**
 * Única fonte de navegação pós-login (0 → criar, 1 → app, 2+ → seletor).
 * Nunca renderiza Navigate para a rota em que já estamos.
 */
export function PostAuthRedirect() {
  const { authReady, isAuthenticated, postAuthDestination } = useData();
  const location = useLocation();

  if (!authReady || !isAuthenticated || postAuthDestination === "pending") {
    return null;
  }

  const destination = postAuthRoute(postAuthDestination);

  if (!shouldNavigatePostAuth(location.pathname, destination)) {
    return null;
  }

  return <Navigate to={destination} replace />;
}
