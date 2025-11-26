// We recommend installing an extension to run jest tests.

const request = require('supertest')
const mongoose = require('mongoose')
const { MongoMemoryServer } = require('mongodb-memory-server')
const app = require('../src/app')
const User = require('../src/model/user.model')

let mongoServer

// increase timeout since starting mongodb-memory-server can take a few seconds
jest.setTimeout(30000)

beforeAll(async () => {
  process.env.JWT_SECRET = 'testsecret'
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


describe('POST /api/auth/login', () => {
  it('should login with username and return 200 + token', async () => {
    // register first so password hashing and user creation are consistent
    await request(app)
      .post('/api/auth/register')
      .send({
        username: 'loginuser',
        email: 'login@example.com',
        password: 'mypassword',
        fullName: { firstName: 'Log', lastName: 'In' }
      })
      .expect(201)

    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'loginuser', password: 'mypassword' })
      .expect(200)

    const cookies = res.headers['set-cookie']
expect(cookies).toBeDefined()
expect(cookies.some(c => c.includes('token='))).toBe(true)

    expect(res.body.user).toMatchObject({
      username: 'loginuser',
      email: 'login@example.com'
    })
  })

  it('should login with email and return 200 + token', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({
        username: 'emailuser',
        email: 'email@example.com',
        password: 'emailpass',
        fullName: { firstName: 'E', lastName: 'User' }
      })
      .expect(201)

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'email@example.com', password: 'emailpass' })
      .expect(200)

    const cookies = res.headers['set-cookie']
expect(cookies).toBeDefined()
expect(cookies.some(c => c.includes('token='))).toBe(true)


    expect(res.body.user).toMatchObject({
      username: 'emailuser',
      email: 'email@example.com'
    })
  })

  it('should return 401 for wrong password', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({
        username: 'badpass',
        email: 'badpass@example.com',
        password: 'rightpass',
        fullName: { firstName: 'Bad', lastName: 'Pass' }
      })
      .expect(201)

    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'badpass', password: 'wrongpass' })
      .expect(401)

    expect(res.body).toHaveProperty('message')
  })

  it('should return 401 for non-existing user', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'doesnotexist', password: 'whatever' })
      .expect(401)

    expect(res.body).toHaveProperty('message')
  })

  it('should return 400 for missing fields', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: '' })
      .expect(400)

    expect(res.body).toHaveProperty('message')
  })
})