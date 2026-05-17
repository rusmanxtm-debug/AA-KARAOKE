import { PrismaClient } from '@prisma/client'

const prismaClientSingleton = () => {
    return new PrismaClient({
        log: process.env.NODE_ENV === 'production'
            ? [
                { level: 'warn',  emit: 'event' },
                { level: 'error', emit: 'event' },
              ]
            : [
                { level: 'query', emit: 'event' },
                { level: 'warn',  emit: 'event' },
                { level: 'error', emit: 'event' },
              ],
    })
}

type PrismaClientSingleton = ReturnType<typeof prismaClientSingleton>

const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClientSingleton | undefined
}

const prisma = globalForPrisma.prisma ?? prismaClientSingleton()

// Log slow queries & errors in all environments
prisma.$on('warn' as never, (e: any) => {
    console.warn('[Prisma WARN]', e)
})
prisma.$on('error' as never, (e: any) => {
    console.error('[Prisma ERROR]', e)
})
if (process.env.NODE_ENV !== 'production') {
    prisma.$on('query' as never, (e: any) => {
        if (e.duration > 500) {
            console.warn(`[Prisma SLOW QUERY] ${e.duration}ms: ${e.query}`)
        }
    })
}

export default prisma

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
