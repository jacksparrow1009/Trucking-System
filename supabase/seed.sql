-- Fictional pilot seed data for Maripur Truck Adda TMS (used by `supabase db reset`).
-- For full Auth user creation + live RLS & delivery-photo verification, run `npm run seed`.

DO $$
DECLARE
  v_office_a UUID := '11111111-1111-4111-8111-111111111101';
  v_office_b UUID := '22222222-2222-4222-8222-222222222202';

  v_party_customer_a UUID := '11111111-1111-4111-8111-000000000011';
  v_party_multan_rec UUID := '11111111-1111-4111-8111-000000000012';
  v_party_lahore_rec UUID := '11111111-1111-4111-8111-000000000013';
  v_party_malik_a UUID := '11111111-1111-4111-8111-000000000014';

  v_party_customer_b UUID := '22222222-2222-4222-8222-000000000021';

  v_bilty_a UUID := '11111111-1111-4111-8111-000000000101';
  v_bilty_b UUID := '11111111-1111-4111-8111-000000000102';
  v_trip_a UUID := '11111111-1111-4111-8111-000000000201';
  v_pay_cash_in UUID := '11111111-1111-4111-8111-000000000301';
  v_pay_cash_out UUID := '11111111-1111-4111-8111-000000000302';
  v_pay_bank_in UUID := '11111111-1111-4111-8111-000000000303';
BEGIN
  -- Office A: Sindh Star Goods Transport (Opening cash = Rs 0)
  INSERT INTO public.offices (id, name, adda_location, phone, address, bilty_prefix, initial_opening_cash_paisa)
  VALUES (
    v_office_a,
    'Sindh Star Goods Transport',
    'Maripur Truck Adda, Karachi',
    '0300-2100456',
    'Plot 14, Gate 3, Hawksbay Road, Maripur Truck Adda, Karachi',
    'BLT',
    0
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.office_sequences (office_id, last_bilty_seq, last_trip_seq, last_receipt_seq)
  VALUES (v_office_a, 2, 1, 3)
  ON CONFLICT (office_id) DO NOTHING;

  -- Office B: Balochistan Express Cargo (isolated tenant)
  INSERT INTO public.offices (id, name, adda_location, phone, address, bilty_prefix, initial_opening_cash_paisa)
  VALUES (
    v_office_b,
    'Balochistan Express Cargo',
    'Maripur Truck Adda, Karachi',
    '0321-8899001',
    'Plot 42, Gate 1, Maripur Truck Adda, Karachi',
    'BEC',
    0
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.office_sequences (office_id, last_bilty_seq, last_trip_seq, last_receipt_seq)
  VALUES (v_office_b, 0, 0, 0)
  ON CONFLICT (office_id) DO NOTHING;

  -- Office A Parties
  INSERT INTO public.parties (id, office_id, name, party_type, phone, city) VALUES
    (v_party_customer_a, v_office_a, 'Al-Falah Trading Co.', 'customer', '0300-5551100', 'Karachi'),
    (v_party_multan_rec, v_office_a, 'Multan Agro Traders', 'customer', '0301-6662200', 'Multan'),
    (v_party_lahore_rec, v_office_a, 'Lahore Hardware Mart', 'customer', '0322-7773300', 'Lahore'),
    (v_party_malik_a, v_office_a, 'Malik Rashid Transport', 'truck_owner', '0333-8884400', 'Karachi'),
    (v_party_customer_b, v_office_b, 'Quetta Dry Fruits House', 'customer', '0311-9995500', 'Quetta')
  ON CONFLICT (id) DO NOTHING;

  -- Bilty A (Karachi -> Multan, Rs 60,000, Delivered) & Bilty B (Karachi -> Lahore, Rs 40,000, In Transit)
  INSERT INTO public.bookings (
    id, office_id, bilty_number, booking_date,
    sender_party_id, receiver_party_id, payer_party_id, payer_role,
    origin, destination, goods_description, package_count, weight_kg,
    agreed_freight_paisa, delivery_status, idempotency_key
  ) VALUES
    (
      v_bilty_a, v_office_a, 'BLT-00001', '2026-12-02',
      v_party_customer_a, v_party_multan_rec, v_party_customer_a, 'sender',
      'Karachi', 'Multan', '120 Bags Industrial Chemical Drums', 120, 4800,
      6000000, 'delivered', '11111111-1111-4111-8111-100000000101'
    ),
    (
      v_bilty_b, v_office_a, 'BLT-00002', '2026-12-02',
      v_party_customer_a, v_party_lahore_rec, v_party_customer_a, 'sender',
      'Karachi', 'Lahore', '85 Cartons Plumbing & Hardware Fittings', 85, 3100,
      4000000, 'in_transit', '11111111-1111-4111-8111-100000000102'
    )
  ON CONFLICT (id) DO NOTHING;

  -- Hired Truck Trip (TKR-842, agreed hire Rs 75,000 with Malik Rashid Transport)
  INSERT INTO public.trips (
    id, office_id, trip_number, trip_date, arrangement,
    truck_number, driver_name, driver_phone, truck_owner_party_id,
    route_origin, route_destination, agreed_hire_paisa, status, idempotency_key
  ) VALUES (
    v_trip_a, v_office_a, 'TRP-00001', '2026-12-02', 'hired',
    'TKR-842', 'Ustad Akram Baloch', '0302-4455667', v_party_malik_a,
    'Karachi', 'Multan / Lahore', 7500000, 'dispatched', '11111111-1111-4111-8111-200000000201'
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.trip_bookings (office_id, trip_id, booking_id, stop_order, stop_city, is_active) VALUES
    (v_office_a, v_trip_a, v_bilty_a, 1, 'Multan', true),
    (v_office_a, v_trip_a, v_bilty_b, 2, 'Lahore', true)
  ON CONFLICT (office_id, trip_id, booking_id) DO NOTHING;

  -- Delivery Confirmation for Bilty A only (Bilty B stays in_transit)
  INSERT INTO public.delivery_confirmations (
    office_id, booking_id, trip_id, receiver_name, delivered_at, receipt_photo_path, notes
  ) VALUES (
    v_office_a, v_bilty_a, v_trip_a, 'Muhammad Saleem (Multan Agro)', '2026-12-02T14:30:00+05:00',
    v_office_a::text || '/' || v_bilty_a::text || '/bilty-a-receipt.png',
    'All 120 bags received in good order at Multan.'
  )
  ON CONFLICT (office_id, booking_id) DO NOTHING;

  -- Payment 1: Rs 30,000 cash from Al-Falah Trading Co. -> allocated to Bilty A
  -- Payment 2: Rs 20,000 cash paid to Malik Rashid Transport
  -- Payment 3: Rs 70,000 bank transfer from Al-Falah Trading Co. -> Rs 30,000 to A, Rs 40,000 to B
  INSERT INTO public.payments (
    id, office_id, receipt_number, payment_date, direction, method, purpose,
    party_id, trip_id, amount_paisa, reference_no, notes, idempotency_key
  ) VALUES
    (
      v_pay_cash_in, v_office_a, 'RCP-00001', '2026-12-02', 'receipt', 'cash', 'customer_freight',
      v_party_customer_a, NULL, 3000000, NULL, 'Cash advance against Bilty A',
      '11111111-1111-4111-8111-300000000301'
    ),
    (
      v_pay_cash_out, v_office_a, 'PAY-00001', '2026-12-02', 'payout', 'cash', 'truck_hire_payment',
      v_party_malik_a, v_trip_a, 2000000, NULL, 'Cash advance hire to truck owner',
      '11111111-1111-4111-8111-300000000302'
    ),
    (
      v_pay_bank_in, v_office_a, 'RCP-00002', '2026-12-02', 'receipt', 'bank_transfer', 'customer_freight',
      v_party_customer_a, NULL, 7000000, 'MEEZAN-TXN-20261202', 'Bank settlement covering remaining A + full B',
      '11111111-1111-4111-8111-300000000303'
    )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.payment_allocations (id, office_id, payment_id, booking_id, amount_paisa) VALUES
    ('11111111-1111-4111-8111-400000000401', v_office_a, v_pay_cash_in, v_bilty_a, 3000000),
    ('11111111-1111-4111-8111-400000000402', v_office_a, v_pay_bank_in, v_bilty_a, 3000000),
    ('11111111-1111-4111-8111-400000000403', v_office_a, v_pay_bank_in, v_bilty_b, 4000000)
  ON CONFLICT (id) DO NOTHING;
END $$;
