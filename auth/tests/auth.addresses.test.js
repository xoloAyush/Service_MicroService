// We recommend installing an extension to run jest tests.

const request = require('supertest')
const mongoose = require('mongoose')
const { MongoMemoryServer } = require('mongodb-memory-server')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const User = require('../src/model/user.model')

let mongoServer
let user
let token

// increase timeout since starting mongodb-memory-server can take a few seconds
jest.setTimeout(30000)

beforeAll(async () => {
  process.env.JWT_SECRET = 'testsecret'
  mongoServer = await MongoMemoryServer.create()
  const uri = mongoServer.getUri()
  await mongoose.connect(uri)
})

afterAll(async () => {
  await mongoose.connection.close()
  await mongoServer.stop()
})

afterEach(async () => {
  // clear db between tests
  await User.deleteMany({})
})

/**
 * Helper to create a user and a signed JWT token cookie
 */
async function createUserAndCookie(addresses = []) {
  user = await User.create({
    username: 'testuser',
    email: 'test@example.com',
    password: 'hashedpass',
    fullName: {                // ✅ ADD THIS
      firstName: 'Test',
      lastName: 'User'
    },
    addresses
  })


  // generate real JWT signed with test secret
  const signedToken = jwt.sign({ id: user._id }, process.env.JWT_SECRET)
  token = `token=${signedToken}`
}

describe('GET /api/auth/users/me/addresses', () => {
  it('should return saved addresses', async () => {
    const addr = {
      _id: new mongoose.Types.ObjectId(),
      street: '123 Main St',
      city: 'Delhi',
      state: 'DL',
      country: 'India',
      pincode: '110001',
      phone: '9876543210',
      isDefault: true
    }
    await createUserAndCookie([addr])

    const res = await request(app)
      .get('/api/auth/users/me/addresses')
      .set('Cookie', [token])
      .expect(200)

    expect(Array.isArray(res.body.addresses)).toBe(true)
    expect(res.body.addresses[0]).toMatchObject({
      street: '123 Main St',
      city: 'Delhi'
    })
  })
})

describe('POST /api/auth/users/me/addresses', () => {
  it('should fail validation for bad pincode/phone', async () => {
    await createUserAndCookie()

    const res = await request(app)
      .post('/api/auth/users/me/addresses')
      .set('Cookie', [token])
      .send({
        street: 'Bad Street',
        city: 'BadCity',
        state: 'BadState',
        country: 'India',
        pincode: 'badcode',
        phone: 'notaphone'
      })
      .expect(400)

    expect(res.body).toHaveProperty('message')
  })

  it('should add a new valid address', async () => {
    await createUserAndCookie()

    const res = await request(app)
      .post('/api/auth/users/me/addresses')
      .set('Cookie', [token])
      .send({
        street: '456 Another Rd',
        city: 'Mumbai',
        state: 'MH',
        country: 'India',
        pincode: '400001',
        phone: '9876501234',
        isDefault: false
      })
      .expect(201)

    expect(res.body.addresses.some(a => a.street === '456 Another Rd')).toBe(true)
  })
})

describe('DELETE /api/auth/users/me/addresses/:addressId', () => {
  it('should remove an existing address', async () => {
    const addrId = new mongoose.Types.ObjectId()
    const addr = {
      _id: addrId,
      street: 'Delete Me St',
      city: 'Delhi',
      state: 'DL',
      country: 'India',
      pincode: '110001',
      phone: '9876543210',
      isDefault: true
    }
    await createUserAndCookie([addr])

    const res = await request(app)
      .delete(`/api/auth/users/me/addresses/${addrId}`)
      .set('Cookie', [token])
      .expect(200)

    expect(res.body).toHaveProperty('message', 'Address removed')

    // check db
    const updatedUser = await User.findById(user._id)
    const stillThere = updatedUser.addresses.some(a => a._id.toString() === addrId.toString())
    expect(stillThere).toBe(false)
  })

  it('should return 404 for non-existent address', async () => {
    await createUserAndCookie()
    const fakeId = new mongoose.Types.ObjectId()

    const res = await request(app)
      .delete(`/api/auth/users/me/addresses/${fakeId}`)
      .set('Cookie', [token])
      .expect(404)

    expect(res.body).toHaveProperty('message')
  })
})
