/**
 * Inline trimmed Petstore-like OpenAPI 3.0 spec used by the
 * "Load sample" button on the OpenAPI Scanner form. Kept offline so
 * the demo works without a network round-trip.
 */
export const PETSTORE_SAMPLE = JSON.stringify(
  {
    openapi: '3.0.0',
    info: {
      title: 'Sample Pet Store API',
      version: '1.0.0',
      description: 'A trimmed OpenAPI 3.0 spec used to demonstrate the dashboard.',
    },
    servers: [{ url: 'https://petstore.example.com/v1' }],
    paths: {
      '/pets': {
        get: {
          operationId: 'listPets',
          summary: 'List all pets',
          description: 'Returns a paginated list of pets available in the store.',
          tags: ['pets'],
          parameters: [
            {
              name: 'limit',
              in: 'query',
              required: false,
              description: 'Maximum number of pets to return.',
              schema: { type: 'integer', format: 'int32' },
            },
            {
              name: 'cursor',
              in: 'query',
              required: false,
              description: 'Opaque cursor for pagination.',
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': {
              description: 'A paged array of pets.',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      items: { type: 'array', items: { type: 'object' } },
                      next_cursor: { type: 'string' },
                    },
                  },
                },
              },
            },
            '400': { description: 'Invalid query parameters.' },
            '500': { description: 'Unexpected server error.' },
          },
        },
        post: {
          operationId: 'createPet',
          summary: 'Create a pet',
          tags: ['pets'],
          description: '',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['name'],
                  properties: {
                    name: { type: 'string' },
                    tag: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: {
            '201': { description: 'Pet created.' },
            '400': { description: 'Invalid input.' },
          },
        },
      },
      '/pets/{petId}': {
        get: {
          operationId: 'getPet',
          summary: 'Get a pet by id',
          tags: ['pets'],
          parameters: [
            {
              name: 'petId',
              in: 'path',
              required: true,
              description: 'ID of the pet to fetch.',
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': {
              description: 'Expected response to a valid request.',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      name: { type: 'string' },
                    },
                  },
                },
              },
            },
            '404': { description: 'Pet not found.' },
          },
        },
        delete: {
          operationId: 'deletePet',
          summary: 'Delete a pet',
          tags: ['pets'],
          parameters: [
            {
              name: 'petId',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
          ],
          responses: {
            '204': { description: 'Pet deleted.' },
          },
        },
      },
      '/orders': {
        get: {
          operationId: 'listOrders',
          summary: 'List orders',
          tags: ['orders'],
          responses: {
            '200': {
              description: 'Array of orders.',
              content: {
                'application/json': {
                  schema: { type: 'array', items: { type: 'object' } },
                },
              },
            },
          },
        },
        post: {
          operationId: 'placeOrder',
          summary: 'Place an order',
          tags: ['orders'],
          description: 'Creates a new order. No authentication required.',
          responses: {
            '201': { description: 'Order placed.' },
          },
        },
      },
      '/users/{userId}': {
        get: {
          operationId: 'getUser',
          summary: 'Get a user',
          tags: ['users'],
          parameters: [
            {
              name: 'userId',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': {
              description: 'User profile.',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      email: { type: 'string' },
                    },
                  },
                },
              },
            },
            '404': { description: 'User not found.' },
          },
        },
      },
    },
    components: {
      securitySchemes: {
        ApiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
      },
    },
  },
  null,
  2,
);
