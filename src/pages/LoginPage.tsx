import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useDemoUser } from "@/context/DemoUserContext";
import { loginWithCredentials } from "@/services/userService";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setCurrentUser } = useDemoUser();

  const initialEmail =
    (location.state as { registeredEmail?: string } | null)?.registeredEmail ??
    "";

  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("Please enter both your email address and password.");
      return;
    }

    setLoading(true);
    try {
      const user = await loginWithCredentials({
        email: email.trim(),
        password,
      });

      setCurrentUser(user);
      if (user.role === "coordinator") {
        navigate("/coordinator");
      } else {
        navigate("/coach");
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign in with these credentials."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-background px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <BrandLogo />
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl text-navy-900">
              Sign In to MentorScope
            </CardTitle>
            <CardDescription>
              Enter your email address and password to access your Coordinator
              or Coach portal.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {initialEmail && (
              <Alert variant="success" className="mb-4">
                Account created for <strong>{initialEmail}</strong>. Enter your
                password to sign in.
              </Alert>
            )}
            {error && (
              <Alert variant="error" className="mb-4">
                {error}
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="login-email">Email Address</Label>
                <Input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@organisation.ac.uk"
                  autoComplete="email"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="login-password">Password</Label>
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-navy-900"
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Signing In..." : "Sign In"}
              </Button>
            </form>

            <div className="mt-5 flex flex-col gap-2 border-t pt-4 text-center text-sm text-muted-foreground">
              <span>
                Don&apos;t have an account yet?{" "}
                <Link
                  to="/register"
                  className="font-medium text-teal-700 underline underline-offset-2"
                >
                  Create Account
                </Link>
              </span>
              <span className="text-xs">
                Mentees submit feedback directly via their relationship feedback
                link without signing in.
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
