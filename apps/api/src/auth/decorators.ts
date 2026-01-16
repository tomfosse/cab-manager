import type { Permission } from '@cab/types'
import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'
import type { AuthContext } from './sessions.service'

export const PUBLIC_ROUTE = 'cab:public'
export const REQUIRED_PERMISSION = 'cab:permission'

export const Public = () => SetMetadata(PUBLIC_ROUTE, true)
export const RequirePermission = (permission: Permission) =>
  SetMetadata(REQUIRED_PERMISSION, permission)

export interface TenantContext {
  cooperativeId: string
  roles: AuthContext['memberships'][number]['roles']
}

declare module 'fastify' {
  interface FastifyRequest {
    auth?: AuthContext
    tenant?: TenantContext
  }
}

export const CurrentAuth = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const auth = context.switchToHttp().getRequest<FastifyRequest>().auth
  if (!auth) throw new Error('CurrentAuth used on a public route')
  return auth
})

export const Tenant = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const tenant = context.switchToHttp().getRequest<FastifyRequest>().tenant
  if (!tenant) throw new Error('Tenant used without a cooperative scoped route')
  return tenant
})
