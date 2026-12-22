-- number_sequences: nomor urut per ruang lingkup, misalnya project:2026.
-- Dinaikkan secara atomik di dalam batch yang sama dengan data yang memakainya.
CREATE TABLE number_sequences (
  scope_key TEXT PRIMARY KEY,
  last_value INTEGER NOT NULL CHECK (last_value > 0)
);
