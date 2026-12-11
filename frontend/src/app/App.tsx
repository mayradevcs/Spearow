import { BrowserRouter } from "react-router";
import { QueryProvider } from "./QueryProvider";
import { AuthProvider } from "./AuthContext";
import { AppRouter } from "./router";

export function App() {
  return (
    <QueryProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRouter />
        </BrowserRouter>
      </AuthProvider>
    </QueryProvider>
  );
}
