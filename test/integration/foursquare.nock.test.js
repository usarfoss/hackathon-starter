const { MongoMemoryServer } = require('mongodb-memory-server');
const nock = require('nock');
const request = require('supertest');

let mongoServer;
let app;

describe('Integration: Foursquare controller with Nock', () => {
  before(async () => {
    // Strictly disable all external network except localhost
    nock.disableNetConnect();
    nock.enableNetConnect('127.0.0.1');
    nock.enableNetConnect('localhost');

    mongoServer = await MongoMemoryServer.create();
    process.env.MONGODB_URI = await mongoServer.getUri();
    process.env.BASE_URL = process.env.BASE_URL || 'http://localhost:8080';
    process.env.FOURSQUARE_APIKEY = 'fsq_dummy_key';

    /* eslint-disable global-require */
    app = require('../../app');
  });

  after(async () => {
    nock.cleanAll();
    nock.enableNetConnect();
    if (mongoServer) await mongoServer.stop();
  });

  it('stubs Foursquare endpoints and renders expected data', async () => {
    const fsq = nock('https://api.foursquare.com')
      .get('/v3/places/search')
      .query(true)
      .reply(200, {
        results: [
          {
            name: 'Test Coffee',
            categories: [
              { name: 'Coffee Shop', icon: { prefix: 'https://img/', suffix: '.png' } },
            ],
            location: { formatted_address: '123 Bean St' },
            distance: 42,
            closed_bucket: 'Open',
          },
        ],
      })
      .get('/v3/places/427ea800f964a520b1211fe3')
      .reply(200, {
        name: 'Test Venue',
        categories: [{ name: 'Food' }],
        location: { address: '1 Main', locality: 'Seattle', region: 'WA' },
        geocodes: { main: { longitude: -122.3, latitude: 47.6 } },
      })
      .get('/v3/places/427ea800f964a520b1211fe3/photos')
      .reply(200, [
        { prefix: 'https://img/', suffix: '/1.jpg' },
        { prefix: 'https://img/', suffix: '/2.jpg' },
      ]);

    const res = await request(app).get('/api/foursquare').expect(200);

    // Verify Nock interceptors were consumed
    if (!fsq.isDone()) {
      throw new Error('Not all Foursquare Nock interceptors were called');
    }

    // Rendered HTML should include key processed values
    // Controller passes trendingVenues.results and slices venuePhotos
    // Check a couple of strings to validate rendering logic executed
    // (we do not snapshot whole HTML to keep test resilient)
    const html = res.text;
    // Trending venue
    if (!html.includes('Test Coffee')) throw new Error('Trending venue not rendered');
    if (!html.includes('Coffee Shop')) throw new Error('Category not rendered');
    // Venue detail
    if (!html.includes('Test Venue')) throw new Error('Venue detail not rendered');
  });
});


