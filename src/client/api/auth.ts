import { appPath } from '#/lib/app-path'
import { emailOTPClient } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'

export const authClient = createAuthClient({
  basePath: appPath('/api/auth'),
  plugins: [emailOTPClient()],
})

export const { emailOtp, signIn, signOut, useSession } = authClient
