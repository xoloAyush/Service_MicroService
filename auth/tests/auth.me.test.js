const request = require('supertest')
const mongoose = require('mongoose')
const { MongoMemoryServer } = require('mongodb-memory-server')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const User = require('../src/model/user.model')

let mongoServer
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
  await User.deleteMany({})
})

describe('GET /api/auth/me', () => {
  it('returns 200 and the user profile when token is valid', async () => {
    const user = await User.create({
      username: 'meuser',
      email: 'me@example.com',
      password: 'secret',
      fullName: { firstName: 'Me', lastName: 'User' }
    })

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1h' })

    // const res = await request(app)
    //   .get('/api/auth/me')
    //   .set('Authorization', `Bearer ${token}`)
    //   .expect(200)

    const res = await request(app)
  .get('/api/auth/me')
  .set('Cookie', [`token=${token}`])
  .expect(200)


    expect(res.body).toHaveProperty('user')
    expect(res.body.user).toMatchObject({
      username: 'meuser',
      email: 'me@example.com'
    })
    expect(res.body.user).toHaveProperty('id')
  })

  it('returns 401 when no Authorization header is provided', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .expect(401)

    expect(res.body).toHaveProperty('message')
  })

  it('returns 401 for an invalid token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.token.here')
      .expect(401)

    expect(res.body).toHaveProperty('message')
  })

  it('returns 401 when token is valid but user does not exist', async () => {
    const fakeId = new mongoose.Types.ObjectId()
    const token = jwt.sign({ id: fakeId }, process.env.JWT_SECRET, { expiresIn: '1h' })

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(401)

    expect(res.body).toHaveProperty('message')
  })
})