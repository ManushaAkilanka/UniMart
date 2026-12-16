import { z } from 'zod';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export const createOrderSchema = z.object({
  body: z
    .object({
      paymentMethod: z.enum(['cash', 'payhere']),
      items: z
        .array(
          z
            .object({
              listingId: z.string().regex(OBJECT_ID_REGEX, 'Invalid listing ID'),
              meetupSpot: z.string().trim().min(1).max(120),
            })
            .strict()
        )
        .min(1, 'Cart cannot be empty')
        .max(20, 'A checkout can contain at most 20 listings'),
      contact: z
        .object({
          phone: z
            .string()
            .trim()
            .regex(/^\+?[0-9][0-9\s()-]{6,19}$/, 'Enter a valid phone number'),
          address: z.string().trim().min(2).max(120),
          city: z.string().trim().min(2).max(80),
        })
        .strict()
        .optional(),
    })
    .strict()
    .refine((data) => data.paymentMethod !== 'payhere' || Boolean(data.contact), {
      message: 'Phone, billing address, and city are required for online payment',
      path: ['contact'],
    }),
});

export const orderIdSchema = z.object({
  params: z.object({ id: z.string().regex(OBJECT_ID_REGEX, 'Invalid order ID') }),
});

export const completeSellerOrderSchema = z.object({
  params: z.object({
    id: z.string().regex(OBJECT_ID_REGEX, 'Invalid order ID'),
    sellerOrderId: z.string().regex(OBJECT_ID_REGEX, 'Invalid seller order ID'),
  }),
});
