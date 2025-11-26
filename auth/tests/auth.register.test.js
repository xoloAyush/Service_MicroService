const request = require('supertest')
const mongoose = require('mongoose')
const { MongoMemoryServer } = require('mongodb-memory-server')
const app = require('../src/app')
const User = require('../src/model/user.model')

// const { validationResult } = require('express-validator');


let mongoServer

// increase timeout since starting mongodb-memory-server can take a few seconds
jest.setTimeout(30000)

beforeAll(async () => {
  process.env.JWT_SECRET = 'testsecret'   // ✅ add this line
  mongoServer = await MongoMemoryServer.create()
  const uri = mongoServer.getUri()
  await mongoose.connect(uri)
})

afterAll(async () => {
  await mongoose.disconnect()
  await mongoServer.stop()
})

afterEach(async () => {
  // clear db between tests
  await User.deleteMany({})
})

describe('POST /api/auth/register', () => {
  it('should register a new user and return 201', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123',
        fullName: { firstName: 'Test', lastName: 'User' }
      })
      .expect(201)

    expect(res.body.user).toHaveProperty('id')
expect(res.body.user).toMatchObject({
  username: 'testuser',
  email: 'test@example.com'
})

    const user = await User.findOne({ username: 'testuser' })
    expect(user).not.toBeNull()
    expect(user.email).toBe('test@example.com')
    expect(user.password).not.toBe('password123') // should be hashed
  })

  it('should return 400 for missing fields', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'u' })
      .expect(400)

    expect(res.body).toHaveProperty('message')
  })

  it('should return 409 when user exists', async () => {
    // create initial user
    const user = new User({ username: 'same', email: 'same@example.com', password: 'x', fullName: { firstName: 'A', lastName: 'B' } })
    await user.save()

    await request(app)
      .post('/api/auth/register')
      .send({ username: 'same', email: 'same@example.com', password: 'test123', fullName: { firstName: 'A', lastName: 'B' } })
      .expect(409)
  })
})

// npm run test

