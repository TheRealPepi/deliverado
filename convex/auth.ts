import Google from "@auth/core/providers/google";
import { ConvexCredentials } from "@convex-dev/auth/providers/ConvexCredentials";
import { convexAuth } from "@convex-dev/auth/server";
import { internal } from "./_generated/api";
import type { DataModel, Id } from "./_generated/dataModel";
import { testLoginSecret, testLoginUser } from "./lib/testLogin";

/**
 * Signing in as one of the test users, without Google: only on a development
 * deployment that has TEST_LOGIN_SECRET (see `lib/testLogin.ts`). Production
 * doesn't have this provider at all.
 */
const TestLogin = ConvexCredentials<DataModel>({
  id: "test",
  authorize: async (credentials, ctx) => {
    // Checked again on every sign-in, not only when the provider is listed.
    const testUser = testLoginUser(credentials, process.env);
    if (testUser === null) return null;
    const userId: Id<"users"> = await ctx.runMutation(internal.testLogin.ensureUser, {
      email: testUser.email,
    });
    return { userId };
  },
});

/**
 * Always asks which Google account to use. Signing out of the app doesn't sign
 * the browser out of Google, so without this Google may silently reuse the
 * previous account, and there's no way to switch to another one.
 */
const GoogleLogin = Google({
  authorization: { params: { prompt: "select_account" } },
});

// Anyone can complete Google sign-in, but every query and mutation checks that
// the email is a member of a company (see lib/access.ts). This lets the app
// show a clear "no access" screen instead of silently bouncing the user.
export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [GoogleLogin, ...(testLoginSecret(process.env) === null ? [] : [TestLogin])],
});
