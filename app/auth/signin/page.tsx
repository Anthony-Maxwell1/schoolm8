"use client";

import { useEffect, useState } from "react";
import { auth } from "@/lib/firebaseClient";
import {
    signInWithEmailAndPassword,
    GoogleAuthProvider,
    signInWithPopup,
    sendPasswordResetEmail,
    getAuth,
    sendEmailVerification,
} from "firebase/auth";
import { useRouter } from "next/navigation";
import { getClientErrorMessage } from "@/lib/client/errors";

const backgroundImage = "/images/backgrounds/builtin/onboarding.png";

export default function SignInPage() {
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [resendBtn, setResendBtn] = useState(false);
    const query = new URLSearchParams(window.location.search);
    const message = query.get("message");
    const redirectUrl = query.get("redirect") || "/dashboard";

    useEffect(() => {
        if (message) {
            setError(getClientErrorMessage(message));
        }
    }, [message]);

    const resetPassword = () => {
        if (!email) {
            setError("Please enter your email to reset password.");
            return;
        }

        const auth = getAuth();
        sendPasswordResetEmail(auth, email)
            .then(() => {
                setError(
                    "Password reset email sent. Please check your inbox. Check your spam folder if the email is not visible.",
                );
            })
            .catch((err) => {
                setError(getClientErrorMessage(err, "Unable to send the password reset email."));
            });
    };
    const createFirestoreDoc = async (user: any) => {
        const token = await user.getIdToken();

        await fetch("/api/auth/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idToken: token }),
        }).then(async (res) => {
            if (!res.ok) {
                throw new Error("Unable to establish the authenticated session.");
            }
        });

        return fetch("/api/auth/init", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
                name: user.displayName || "",
                email: user.email || "",
            }),
        })
            .then((res: any) => res.json())
            .then((data: any) => {
                if (!data.status) {
                    throw new Error(data.error || "Failed to initialize user data");
                }
                console.log(data);
                if (data.created) {
                    router.push("/onboarding");
                } else {
                    router.push(redirectUrl);
                }
            })
            .catch((err: unknown) => {
                console.error("Error initializing user data:", err);
                throw err;
            });
    };

    const handleSignIn = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError("");
        setResendBtn(false);

        try {
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;

            if (!user.emailVerified) {
                setError("Please verify your email before signing in.");
                setResendBtn(true);

                await auth.signOut(); // 🔑 CRITICAL: kill session
                return;
            }

            await createFirestoreDoc(user);
        } catch (err: unknown) {
            setError(getClientErrorMessage(err, "Unable to sign in."));
        } finally {
            setLoading(false);
        }
    };

    const resendVerification = async () => {
        try {
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            await sendEmailVerification(userCredential.user);
            await auth.signOut();

            setError("Verification email resent. Check your inbox.");
        } catch (err: unknown) {
            setError(getClientErrorMessage(err, "Unable to resend the verification email."));
        }
    };
    const handleGoogleSignIn = async () => {
        setLoading(true);
        setError("");

        try {
            const provider = new GoogleAuthProvider();
            const result = await signInWithPopup(auth, provider);
            await createFirestoreDoc(result.user);
            // router.push("/dashboard");
        } catch (err: unknown) {
            setError(getClientErrorMessage(err, "Unable to sign in with Google."));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div
            className="relative min-h-screen bg-cover bg-center"
            style={{ backgroundImage: `url(${backgroundImage})` }}
        >
            <div className="absolute inset-0 bg-linear-to-b from-black/40 via-black/30 to-black/50 backdrop-blur-sm" />

            <div className="relative z-10 flex min-h-screen items-center justify-center px-4">
                <div className="w-full max-w-md rounded-2xl bg-white/90 p-8 shadow-2xl ring-1 ring-black/10 dark:bg-slate-900/80 dark:ring-white/5">
                    <div className="">
                        <a
                            href="/auth"
                            className="bg-white text-blue-600 hover:bg-blue-100 focus:outline-none focus:ring-2 focus:ring-blue-500 p-2 rounded-lg absolute"
                        >
                            ← Go back
                        </a>
                        <div className="mb-6 text-center w-full">
                            <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
                                Sign In
                            </h1>
                        </div>
                    </div>{" "}
                    <div className="flex flex-col gap-4">
                        {error && (
                            <div
                                className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative"
                                role="alert"
                            >
                                <span className="block sm:inline">{error}</span>
                                {resendBtn && (
                                    <button
                                        type="button"
                                        className="text-sm text-blue-600 hover:underline"
                                        onClick={resendVerification}
                                    >
                                        Resend Verification Email
                                    </button>
                                )}
                            </div>
                        )}
                        <form className="flex flex-col gap-4" onSubmit={handleSignIn}>
                            <div className="flex flex-col gap-1">
                                <label>Email</label>
                                <input
                                    className="border border-gray-300 rounded-md p-2"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="flex flex-col gap-1">
                                <label>Password</label>
                                <input
                                    className="border border-gray-300 rounded-md p-2"
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                />
                                <button
                                    type="button"
                                    className="text-sm text-blue-600 hover:underline self-end"
                                    onClick={resetPassword}
                                >
                                    Forgot password?
                                </button>
                            </div>
                            <button
                                type="submit"
                                className="flex w-full items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                disabled={loading}
                            >
                                {loading ? "Signing In..." : "Sign In"}
                            </button>
                        </form>
                        <button
                            type="button"
                            className="flex w-full items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-transparent dark:text-slate-200"
                            onClick={handleGoogleSignIn}
                            disabled={loading}
                        >
                            {loading ? "Signing in..." : "Sign In with Google"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
