import 'reflect-metadata'
import { config } from 'dotenv'

config({ path: '.env.test', quiet: true })
process.env.NODE_ENV = 'test'
