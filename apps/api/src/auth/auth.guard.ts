import { hasPermission, type Permission } from '@cab/types'
import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { FastifyRequest } from 'fastify'
import { forbidden, unauthorized } from '../common/errors'
import { PUBLIC_ROUTE, REQUIRED_PERMISSION } from './decorators'
import { SessionsService } from './sessions.service'

export const SESSION_COOKIE = 'cab_session'
export const REFRESH_COOKIE = 'cab_refresh'
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export function bearerOf(request: FastifyRequest) {
  const header = request.headers.authorization
  if (header?.startsWith('Bearer ')) return { token: header.slice(7), fromCookie: false }
  const cookie = request.cookies?.[SESSION_COOKIE]
  return cookie ? { token: cookie, fromCookie: true } : null
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionsService,
  ) {}

  async canActivate(context: ExecutionContext) {
    if (context.getType() !== 'http') return true
    const targets = [context.getHandler(), context.getClass()]
    const request = context.switchToHttp().getRequest<FastifyRequest>()
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, targets)
    const credentials = bearerOf(request)

    if (credentials) {
      if (credentials.fromCookie && !SAFE_METHODS.has(request.method)) {
        if (request.headers['x-cab-client'] !== 'web') throw forbidden('Requête refusée')
      }
      const auth = await this.sessions.resolve(credentials.token)
      if (auth) request.auth = auth
    }
    if (isPublic) return true
    if (!request.auth) throw unauthorized()

    const permission = this.reflector.getAllAndOverride<Permission | undefined>(
      REQUIRED_PERMISSION,
      targets,
    )
    if (!permission) return true

    const cooperativeId = request.headers['x-cooperative-id']
    if (typeof cooperativeId !== 'string') throw forbidden('Coopérative non précisée')
    const membership = request.auth.memberships.find(
      (candidate) => candidate.cooperativeId === cooperativeId,
    )
    if (!membership || !hasPermission(membership.roles, permission)) throw forbidden()
    request.tenant = { cooperativeId, roles: membership.roles }
    return true
  }
}
