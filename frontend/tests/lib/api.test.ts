import {
  getCurrentUser,
  listEvents,
  loginUser,
  registerUser,
} from '../../src/lib/api'

describe("Authentication API", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends registration credentials to the backend", async () => {
    const mockResponse = {
      id: "user-123",
      email: "test@example.com",
      role: "customer",
    };

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(mockResponse), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const result = await registerUser({
      email: "test@example.com",
      password: "password123",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8000/api/auth/register",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          email: "test@example.com",
          password: "password123",
        }),
      }),
    );

    expect(result).toEqual(mockResponse);
  });

  it("sends login credentials and receives a JWT token", async () => {
    const mockResponse = {
      access_token: "test-jwt-token",
      token_type: "bearer",
      expires_in: 1800,
    };

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(mockResponse), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const result = await loginUser({
      email: "test@example.com",
      password: "password123",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8000/api/auth/login",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          email: "test@example.com",
          password: "password123",
        }),
      }),
    );

    expect(result.access_token).toBe("test-jwt-token");
  });

  it("handles backend authentication errors", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ detail: "Incorrect email or password" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(
      loginUser({
        email: "test@example.com",
        password: "wrong-password",
      }),
    ).rejects.toThrow("Incorrect email or password");
  });
});


it('fetches the current user with a Bearer token', async () => {
  const mockUser = {
    id: 'user-123',
    email: 'test@example.com',
    role: 'customer',
  }

  const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify(mockUser), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  )

  const result = await getCurrentUser('test-jwt-token')

  expect(fetchMock).toHaveBeenCalledWith(
    'http://localhost:8000/api/auth/me',
    expect.objectContaining({
      headers: expect.any(Headers),
    }),
  )

  const requestHeaders = fetchMock.mock.calls[0][1]?.headers

  expect(new Headers(requestHeaders).get('Authorization')).toBe(
    'Bearer test-jwt-token',
  )

  expect(result).toEqual(mockUser)
})


it('fetches events including their image URLs', async () => {
  const mockEvents = [
    {
      id: 'event-123',
      event_code: 'EVT001',
      name: 'Summer Music Festival',
      venue: 'Mumbai Arena',
      category: 'Music',
      image_url: 'https://example.com/concert.jpg',
      starts_at: '2027-01-15T18:00:00Z',
      ticket_price: '999.00',
      capacity: 500,
      available_seats: 450,
    },
  ]

  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify(mockEvents), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  )

  const result = await listEvents()

  expect(result[0].image_url).toBe(
    'https://example.com/concert.jpg',
  )
})