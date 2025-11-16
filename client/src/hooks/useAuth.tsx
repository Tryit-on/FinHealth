// useAuth hook - Check if user is authenticated
import { useQuery } from "@tanstack/react-query";

export function useAuth() {
  const { data: user, isLoading, error } = useQuery({
    queryKey: ["/api/auth/user"],
    retry: false,
    refetchOnWindowFocus: false,
  });

  const isAuthenticated = !isLoading && !error && !!user;

  return {
    user,
    isLoading,
    isAuthenticated,
  };
}
