-- Wilayah administrasi pemerintahan: 38 provinsi serta 514 kabupaten dan kota (416 + 98).
-- Sumber resmi: Kepmendagri No. 300.2.2-2138 Tahun 2025 (ditetapkan 25 April 2025).
-- Salinan terbaca mesin: github.com/cahyadsn/wilayah, berkas db/wilayah.sql, commit
-- d68e8d5516f969d1905d0b2940f20034becb0db7, lisensi MIT. Rincian dan cara membuat ulang:
-- docs/02-database/regions/REGION_DATA.md. Jangan disunting manual.
-- Kode ditulis tanpa titik: provinsi 32, kabupaten atau kota 3201 (Kemendagri: 32.01).
CREATE TABLE provinces (
  code TEXT PRIMARY KEY CHECK (code GLOB '[0-9][0-9]'),
  name TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX ix_provinces_order ON provinces (sort_order, code);

CREATE TABLE cities (
  code TEXT PRIMARY KEY CHECK (code GLOB '[0-9][0-9][0-9][0-9]'),
  province_code TEXT NOT NULL REFERENCES provinces (code),
  name TEXT NOT NULL,
  UNIQUE (province_code, name),
  CHECK (substr(code, 1, 2) = province_code)
);

-- Urutan provinsi mengikuti urutan kode resmi.
INSERT INTO provinces (code, name, sort_order) VALUES
  ('11', 'Aceh', 10),
  ('12', 'Sumatera Utara', 20),
  ('13', 'Sumatera Barat', 30),
  ('14', 'Riau', 40),
  ('15', 'Jambi', 50),
  ('16', 'Sumatera Selatan', 60),
  ('17', 'Bengkulu', 70),
  ('18', 'Lampung', 80),
  ('19', 'Kepulauan Bangka Belitung', 90),
  ('21', 'Kepulauan Riau', 100),
  ('31', 'Daerah Khusus Ibukota Jakarta', 110),
  ('32', 'Jawa Barat', 120),
  ('33', 'Jawa Tengah', 130),
  ('34', 'Daerah Istimewa Yogyakarta', 140),
  ('35', 'Jawa Timur', 150),
  ('36', 'Banten', 160),
  ('51', 'Bali', 170),
  ('52', 'Nusa Tenggara Barat', 180),
  ('53', 'Nusa Tenggara Timur', 190),
  ('61', 'Kalimantan Barat', 200),
  ('62', 'Kalimantan Tengah', 210),
  ('63', 'Kalimantan Selatan', 220),
  ('64', 'Kalimantan Timur', 230),
  ('65', 'Kalimantan Utara', 240),
  ('71', 'Sulawesi Utara', 250),
  ('72', 'Sulawesi Tengah', 260),
  ('73', 'Sulawesi Selatan', 270),
  ('74', 'Sulawesi Tenggara', 280),
  ('75', 'Gorontalo', 290),
  ('76', 'Sulawesi Barat', 300),
  ('81', 'Maluku', 310),
  ('82', 'Maluku Utara', 320),
  ('91', 'Papua', 330),
  ('92', 'Papua Barat', 340),
  ('93', 'Papua Selatan', 350),
  ('94', 'Papua Tengah', 360),
  ('95', 'Papua Pegunungan', 370),
  ('96', 'Papua Barat Daya', 380)
ON CONFLICT DO NOTHING;

-- Aceh: 23
INSERT INTO cities (code, province_code, name) VALUES
  ('1101', '11', 'Kabupaten Aceh Selatan'),
  ('1102', '11', 'Kabupaten Aceh Tenggara'),
  ('1103', '11', 'Kabupaten Aceh Timur'),
  ('1104', '11', 'Kabupaten Aceh Tengah'),
  ('1105', '11', 'Kabupaten Aceh Barat'),
  ('1106', '11', 'Kabupaten Aceh Besar'),
  ('1107', '11', 'Kabupaten Pidie'),
  ('1108', '11', 'Kabupaten Aceh Utara'),
  ('1109', '11', 'Kabupaten Simeulue'),
  ('1110', '11', 'Kabupaten Aceh Singkil'),
  ('1111', '11', 'Kabupaten Bireuen'),
  ('1112', '11', 'Kabupaten Aceh Barat Daya'),
  ('1113', '11', 'Kabupaten Gayo Lues'),
  ('1114', '11', 'Kabupaten Aceh Jaya'),
  ('1115', '11', 'Kabupaten Nagan Raya'),
  ('1116', '11', 'Kabupaten Aceh Tamiang'),
  ('1117', '11', 'Kabupaten Bener Meriah'),
  ('1118', '11', 'Kabupaten Pidie Jaya'),
  ('1171', '11', 'Kota Banda Aceh'),
  ('1172', '11', 'Kota Sabang'),
  ('1173', '11', 'Kota Lhokseumawe'),
  ('1174', '11', 'Kota Langsa'),
  ('1175', '11', 'Kota Subulussalam')
ON CONFLICT DO NOTHING;

-- Sumatera Utara: 33
INSERT INTO cities (code, province_code, name) VALUES
  ('1201', '12', 'Kabupaten Tapanuli Tengah'),
  ('1202', '12', 'Kabupaten Tapanuli Utara'),
  ('1203', '12', 'Kabupaten Tapanuli Selatan'),
  ('1204', '12', 'Kabupaten Nias'),
  ('1205', '12', 'Kabupaten Langkat'),
  ('1206', '12', 'Kabupaten Karo'),
  ('1207', '12', 'Kabupaten Deli Serdang'),
  ('1208', '12', 'Kabupaten Simalungun'),
  ('1209', '12', 'Kabupaten Asahan'),
  ('1210', '12', 'Kabupaten Labuhanbatu'),
  ('1211', '12', 'Kabupaten Dairi'),
  ('1212', '12', 'Kabupaten Toba'),
  ('1213', '12', 'Kabupaten Mandailing Natal'),
  ('1214', '12', 'Kabupaten Nias Selatan'),
  ('1215', '12', 'Kabupaten Pakpak Bharat'),
  ('1216', '12', 'Kabupaten Humbang Hasundutan'),
  ('1217', '12', 'Kabupaten Samosir'),
  ('1218', '12', 'Kabupaten Serdang Bedagai'),
  ('1219', '12', 'Kabupaten Batu Bara'),
  ('1220', '12', 'Kabupaten Padang Lawas Utara'),
  ('1221', '12', 'Kabupaten Padang Lawas'),
  ('1222', '12', 'Kabupaten Labuhanbatu Selatan'),
  ('1223', '12', 'Kabupaten Labuhanbatu Utara'),
  ('1224', '12', 'Kabupaten Nias Utara'),
  ('1225', '12', 'Kabupaten Nias Barat'),
  ('1271', '12', 'Kota Medan'),
  ('1272', '12', 'Kota Pematangsiantar'),
  ('1273', '12', 'Kota Sibolga'),
  ('1274', '12', 'Kota Tanjungbalai'),
  ('1275', '12', 'Kota Binjai'),
  ('1276', '12', 'Kota Tebing Tinggi'),
  ('1277', '12', 'Kota Padangsidimpuan'),
  ('1278', '12', 'Kota Gunungsitoli')
ON CONFLICT DO NOTHING;

-- Sumatera Barat: 19
INSERT INTO cities (code, province_code, name) VALUES
  ('1301', '13', 'Kabupaten Pesisir Selatan'),
  ('1302', '13', 'Kabupaten Solok'),
  ('1303', '13', 'Kabupaten Sijunjung'),
  ('1304', '13', 'Kabupaten Tanah Datar'),
  ('1305', '13', 'Kabupaten Padang Pariaman'),
  ('1306', '13', 'Kabupaten Agam'),
  ('1307', '13', 'Kabupaten Lima Puluh Kota'),
  ('1308', '13', 'Kabupaten Pasaman'),
  ('1309', '13', 'Kabupaten Kepulauan Mentawai'),
  ('1310', '13', 'Kabupaten Dharmasraya'),
  ('1311', '13', 'Kabupaten Solok Selatan'),
  ('1312', '13', 'Kabupaten Pasaman Barat'),
  ('1371', '13', 'Kota Padang'),
  ('1372', '13', 'Kota Solok'),
  ('1373', '13', 'Kota Sawahlunto'),
  ('1374', '13', 'Kota Padang Panjang'),
  ('1375', '13', 'Kota Bukittinggi'),
  ('1376', '13', 'Kota Payakumbuh'),
  ('1377', '13', 'Kota Pariaman')
ON CONFLICT DO NOTHING;

-- Riau: 12
INSERT INTO cities (code, province_code, name) VALUES
  ('1401', '14', 'Kabupaten Kampar'),
  ('1402', '14', 'Kabupaten Indragiri Hulu'),
  ('1403', '14', 'Kabupaten Bengkalis'),
  ('1404', '14', 'Kabupaten Indragiri Hilir'),
  ('1405', '14', 'Kabupaten Pelalawan'),
  ('1406', '14', 'Kabupaten Rokan Hulu'),
  ('1407', '14', 'Kabupaten Rokan Hilir'),
  ('1408', '14', 'Kabupaten Siak'),
  ('1409', '14', 'Kabupaten Kuantan Singingi'),
  ('1410', '14', 'Kabupaten Kepulauan Meranti'),
  ('1471', '14', 'Kota Pekanbaru'),
  ('1472', '14', 'Kota Dumai')
ON CONFLICT DO NOTHING;

-- Jambi: 11
INSERT INTO cities (code, province_code, name) VALUES
  ('1501', '15', 'Kabupaten Kerinci'),
  ('1502', '15', 'Kabupaten Merangin'),
  ('1503', '15', 'Kabupaten Sarolangun'),
  ('1504', '15', 'Kabupaten Batanghari'),
  ('1505', '15', 'Kabupaten Muaro Jambi'),
  ('1506', '15', 'Kabupaten Tanjung Jabung Barat'),
  ('1507', '15', 'Kabupaten Tanjung Jabung Timur'),
  ('1508', '15', 'Kabupaten Bungo'),
  ('1509', '15', 'Kabupaten Tebo'),
  ('1571', '15', 'Kota Jambi'),
  ('1572', '15', 'Kota Sungai Penuh')
ON CONFLICT DO NOTHING;

-- Sumatera Selatan: 17
INSERT INTO cities (code, province_code, name) VALUES
  ('1601', '16', 'Kabupaten Ogan Komering Ulu'),
  ('1602', '16', 'Kabupaten Ogan Komering Ilir'),
  ('1603', '16', 'Kabupaten Muara Enim'),
  ('1604', '16', 'Kabupaten Lahat'),
  ('1605', '16', 'Kabupaten Musi Rawas'),
  ('1606', '16', 'Kabupaten Musi Banyuasin'),
  ('1607', '16', 'Kabupaten Banyuasin'),
  ('1608', '16', 'Kabupaten Ogan Komering Ulu Timur'),
  ('1609', '16', 'Kabupaten Ogan Komering Ulu Selatan'),
  ('1610', '16', 'Kabupaten Ogan Ilir'),
  ('1611', '16', 'Kabupaten Empat Lawang'),
  ('1612', '16', 'Kabupaten Penukal Abab Lematang Ilir'),
  ('1613', '16', 'Kabupaten Musi Rawas Utara'),
  ('1671', '16', 'Kota Palembang'),
  ('1672', '16', 'Kota Pagar Alam'),
  ('1673', '16', 'Kota Lubuk Linggau'),
  ('1674', '16', 'Kota Prabumulih')
ON CONFLICT DO NOTHING;

-- Bengkulu: 10
INSERT INTO cities (code, province_code, name) VALUES
  ('1701', '17', 'Kabupaten Bengkulu Selatan'),
  ('1702', '17', 'Kabupaten Rejang Lebong'),
  ('1703', '17', 'Kabupaten Bengkulu Utara'),
  ('1704', '17', 'Kabupaten Kaur'),
  ('1705', '17', 'Kabupaten Seluma'),
  ('1706', '17', 'Kabupaten Mukomuko'),
  ('1707', '17', 'Kabupaten Lebong'),
  ('1708', '17', 'Kabupaten Kepahiang'),
  ('1709', '17', 'Kabupaten Bengkulu Tengah'),
  ('1771', '17', 'Kota Bengkulu')
ON CONFLICT DO NOTHING;

-- Lampung: 15
INSERT INTO cities (code, province_code, name) VALUES
  ('1801', '18', 'Kabupaten Lampung Selatan'),
  ('1802', '18', 'Kabupaten Lampung Tengah'),
  ('1803', '18', 'Kabupaten Lampung Utara'),
  ('1804', '18', 'Kabupaten Lampung Barat'),
  ('1805', '18', 'Kabupaten Tulang Bawang'),
  ('1806', '18', 'Kabupaten Tanggamus'),
  ('1807', '18', 'Kabupaten Lampung Timur'),
  ('1808', '18', 'Kabupaten Way Kanan'),
  ('1809', '18', 'Kabupaten Pesawaran'),
  ('1810', '18', 'Kabupaten Pringsewu'),
  ('1811', '18', 'Kabupaten Mesuji'),
  ('1812', '18', 'Kabupaten Tulang Bawang Barat'),
  ('1813', '18', 'Kabupaten Pesisir Barat'),
  ('1871', '18', 'Kota Bandar Lampung'),
  ('1872', '18', 'Kota Metro')
ON CONFLICT DO NOTHING;

-- Kepulauan Bangka Belitung: 7
INSERT INTO cities (code, province_code, name) VALUES
  ('1901', '19', 'Kabupaten Bangka'),
  ('1902', '19', 'Kabupaten Belitung'),
  ('1903', '19', 'Kabupaten Bangka Selatan'),
  ('1904', '19', 'Kabupaten Bangka Tengah'),
  ('1905', '19', 'Kabupaten Bangka Barat'),
  ('1906', '19', 'Kabupaten Belitung Timur'),
  ('1971', '19', 'Kota Pangkal Pinang')
ON CONFLICT DO NOTHING;

-- Kepulauan Riau: 7
INSERT INTO cities (code, province_code, name) VALUES
  ('2101', '21', 'Kabupaten Bintan'),
  ('2102', '21', 'Kabupaten Karimun'),
  ('2103', '21', 'Kabupaten Natuna'),
  ('2104', '21', 'Kabupaten Lingga'),
  ('2105', '21', 'Kabupaten Kepulauan Anambas'),
  ('2171', '21', 'Kota Batam'),
  ('2172', '21', 'Kota Tanjung Pinang')
ON CONFLICT DO NOTHING;

-- Daerah Khusus Ibukota Jakarta: 6
INSERT INTO cities (code, province_code, name) VALUES
  ('3101', '31', 'Kabupaten Administrasi Kepulauan Seribu'),
  ('3171', '31', 'Kota Administrasi Jakarta Pusat'),
  ('3172', '31', 'Kota Administrasi Jakarta Utara'),
  ('3173', '31', 'Kota Administrasi Jakarta Barat'),
  ('3174', '31', 'Kota Administrasi Jakarta Selatan'),
  ('3175', '31', 'Kota Administrasi Jakarta Timur')
ON CONFLICT DO NOTHING;

-- Jawa Barat: 27
INSERT INTO cities (code, province_code, name) VALUES
  ('3201', '32', 'Kabupaten Bogor'),
  ('3202', '32', 'Kabupaten Sukabumi'),
  ('3203', '32', 'Kabupaten Cianjur'),
  ('3204', '32', 'Kabupaten Bandung'),
  ('3205', '32', 'Kabupaten Garut'),
  ('3206', '32', 'Kabupaten Tasikmalaya'),
  ('3207', '32', 'Kabupaten Ciamis'),
  ('3208', '32', 'Kabupaten Kuningan'),
  ('3209', '32', 'Kabupaten Cirebon'),
  ('3210', '32', 'Kabupaten Majalengka'),
  ('3211', '32', 'Kabupaten Sumedang'),
  ('3212', '32', 'Kabupaten Indramayu'),
  ('3213', '32', 'Kabupaten Subang'),
  ('3214', '32', 'Kabupaten Purwakarta'),
  ('3215', '32', 'Kabupaten Karawang'),
  ('3216', '32', 'Kabupaten Bekasi'),
  ('3217', '32', 'Kabupaten Bandung Barat'),
  ('3218', '32', 'Kabupaten Pangandaran'),
  ('3271', '32', 'Kota Bogor'),
  ('3272', '32', 'Kota Sukabumi'),
  ('3273', '32', 'Kota Bandung'),
  ('3274', '32', 'Kota Cirebon'),
  ('3275', '32', 'Kota Bekasi'),
  ('3276', '32', 'Kota Depok'),
  ('3277', '32', 'Kota Cimahi'),
  ('3278', '32', 'Kota Tasikmalaya'),
  ('3279', '32', 'Kota Banjar')
ON CONFLICT DO NOTHING;

-- Jawa Tengah: 35
INSERT INTO cities (code, province_code, name) VALUES
  ('3301', '33', 'Kabupaten Cilacap'),
  ('3302', '33', 'Kabupaten Banyumas'),
  ('3303', '33', 'Kabupaten Purbalingga'),
  ('3304', '33', 'Kabupaten Banjarnegara'),
  ('3305', '33', 'Kabupaten Kebumen'),
  ('3306', '33', 'Kabupaten Purworejo'),
  ('3307', '33', 'Kabupaten Wonosobo'),
  ('3308', '33', 'Kabupaten Magelang'),
  ('3309', '33', 'Kabupaten Boyolali'),
  ('3310', '33', 'Kabupaten Klaten'),
  ('3311', '33', 'Kabupaten Sukoharjo'),
  ('3312', '33', 'Kabupaten Wonogiri'),
  ('3313', '33', 'Kabupaten Karanganyar'),
  ('3314', '33', 'Kabupaten Sragen'),
  ('3315', '33', 'Kabupaten Grobogan'),
  ('3316', '33', 'Kabupaten Blora'),
  ('3317', '33', 'Kabupaten Rembang'),
  ('3318', '33', 'Kabupaten Pati'),
  ('3319', '33', 'Kabupaten Kudus'),
  ('3320', '33', 'Kabupaten Jepara'),
  ('3321', '33', 'Kabupaten Demak'),
  ('3322', '33', 'Kabupaten Semarang'),
  ('3323', '33', 'Kabupaten Temanggung'),
  ('3324', '33', 'Kabupaten Kendal'),
  ('3325', '33', 'Kabupaten Batang'),
  ('3326', '33', 'Kabupaten Pekalongan'),
  ('3327', '33', 'Kabupaten Pemalang'),
  ('3328', '33', 'Kabupaten Tegal'),
  ('3329', '33', 'Kabupaten Brebes'),
  ('3371', '33', 'Kota Magelang'),
  ('3372', '33', 'Kota Surakarta'),
  ('3373', '33', 'Kota Salatiga'),
  ('3374', '33', 'Kota Semarang'),
  ('3375', '33', 'Kota Pekalongan'),
  ('3376', '33', 'Kota Tegal')
ON CONFLICT DO NOTHING;

-- Daerah Istimewa Yogyakarta: 5
INSERT INTO cities (code, province_code, name) VALUES
  ('3401', '34', 'Kabupaten Kulon Progo'),
  ('3402', '34', 'Kabupaten Bantul'),
  ('3403', '34', 'Kabupaten Gunungkidul'),
  ('3404', '34', 'Kabupaten Sleman'),
  ('3471', '34', 'Kota Yogyakarta')
ON CONFLICT DO NOTHING;

-- Jawa Timur: 38
INSERT INTO cities (code, province_code, name) VALUES
  ('3501', '35', 'Kabupaten Pacitan'),
  ('3502', '35', 'Kabupaten Ponorogo'),
  ('3503', '35', 'Kabupaten Trenggalek'),
  ('3504', '35', 'Kabupaten Tulungagung'),
  ('3505', '35', 'Kabupaten Blitar'),
  ('3506', '35', 'Kabupaten Kediri'),
  ('3507', '35', 'Kabupaten Malang'),
  ('3508', '35', 'Kabupaten Lumajang'),
  ('3509', '35', 'Kabupaten Jember'),
  ('3510', '35', 'Kabupaten Banyuwangi'),
  ('3511', '35', 'Kabupaten Bondowoso'),
  ('3512', '35', 'Kabupaten Situbondo'),
  ('3513', '35', 'Kabupaten Probolinggo'),
  ('3514', '35', 'Kabupaten Pasuruan'),
  ('3515', '35', 'Kabupaten Sidoarjo'),
  ('3516', '35', 'Kabupaten Mojokerto'),
  ('3517', '35', 'Kabupaten Jombang'),
  ('3518', '35', 'Kabupaten Nganjuk'),
  ('3519', '35', 'Kabupaten Madiun'),
  ('3520', '35', 'Kabupaten Magetan'),
  ('3521', '35', 'Kabupaten Ngawi'),
  ('3522', '35', 'Kabupaten Bojonegoro'),
  ('3523', '35', 'Kabupaten Tuban'),
  ('3524', '35', 'Kabupaten Lamongan'),
  ('3525', '35', 'Kabupaten Gresik'),
  ('3526', '35', 'Kabupaten Bangkalan'),
  ('3527', '35', 'Kabupaten Sampang'),
  ('3528', '35', 'Kabupaten Pamekasan'),
  ('3529', '35', 'Kabupaten Sumenep'),
  ('3571', '35', 'Kota Kediri'),
  ('3572', '35', 'Kota Blitar'),
  ('3573', '35', 'Kota Malang'),
  ('3574', '35', 'Kota Probolinggo'),
  ('3575', '35', 'Kota Pasuruan'),
  ('3576', '35', 'Kota Mojokerto'),
  ('3577', '35', 'Kota Madiun'),
  ('3578', '35', 'Kota Surabaya'),
  ('3579', '35', 'Kota Batu')
ON CONFLICT DO NOTHING;

-- Banten: 8
INSERT INTO cities (code, province_code, name) VALUES
  ('3601', '36', 'Kabupaten Pandeglang'),
  ('3602', '36', 'Kabupaten Lebak'),
  ('3603', '36', 'Kabupaten Tangerang'),
  ('3604', '36', 'Kabupaten Serang'),
  ('3671', '36', 'Kota Tangerang'),
  ('3672', '36', 'Kota Cilegon'),
  ('3673', '36', 'Kota Serang'),
  ('3674', '36', 'Kota Tangerang Selatan')
ON CONFLICT DO NOTHING;

-- Bali: 9
INSERT INTO cities (code, province_code, name) VALUES
  ('5101', '51', 'Kabupaten Jembrana'),
  ('5102', '51', 'Kabupaten Tabanan'),
  ('5103', '51', 'Kabupaten Badung'),
  ('5104', '51', 'Kabupaten Gianyar'),
  ('5105', '51', 'Kabupaten Klungkung'),
  ('5106', '51', 'Kabupaten Bangli'),
  ('5107', '51', 'Kabupaten Karangasem'),
  ('5108', '51', 'Kabupaten Buleleng'),
  ('5171', '51', 'Kota Denpasar')
ON CONFLICT DO NOTHING;

-- Nusa Tenggara Barat: 10
INSERT INTO cities (code, province_code, name) VALUES
  ('5201', '52', 'Kabupaten Lombok Barat'),
  ('5202', '52', 'Kabupaten Lombok Tengah'),
  ('5203', '52', 'Kabupaten Lombok Timur'),
  ('5204', '52', 'Kabupaten Sumbawa'),
  ('5205', '52', 'Kabupaten Dompu'),
  ('5206', '52', 'Kabupaten Bima'),
  ('5207', '52', 'Kabupaten Sumbawa Barat'),
  ('5208', '52', 'Kabupaten Lombok Utara'),
  ('5271', '52', 'Kota Mataram'),
  ('5272', '52', 'Kota Bima')
ON CONFLICT DO NOTHING;

-- Nusa Tenggara Timur: 22
INSERT INTO cities (code, province_code, name) VALUES
  ('5301', '53', 'Kabupaten Kupang'),
  ('5302', '53', 'Kabupaten Timor Tengah Selatan'),
  ('5303', '53', 'Kabupaten Timor Tengah Utara'),
  ('5304', '53', 'Kabupaten Belu'),
  ('5305', '53', 'Kabupaten Alor'),
  ('5306', '53', 'Kabupaten Flores Timur'),
  ('5307', '53', 'Kabupaten Sikka'),
  ('5308', '53', 'Kabupaten Ende'),
  ('5309', '53', 'Kabupaten Ngada'),
  ('5310', '53', 'Kabupaten Manggarai'),
  ('5311', '53', 'Kabupaten Sumba Timur'),
  ('5312', '53', 'Kabupaten Sumba Barat'),
  ('5313', '53', 'Kabupaten Lembata'),
  ('5314', '53', 'Kabupaten Rote Ndao'),
  ('5315', '53', 'Kabupaten Manggarai Barat'),
  ('5316', '53', 'Kabupaten Nagekeo'),
  ('5317', '53', 'Kabupaten Sumba Tengah'),
  ('5318', '53', 'Kabupaten Sumba Barat Daya'),
  ('5319', '53', 'Kabupaten Manggarai Timur'),
  ('5320', '53', 'Kabupaten Sabu Raijua'),
  ('5321', '53', 'Kabupaten Malaka'),
  ('5371', '53', 'Kota Kupang')
ON CONFLICT DO NOTHING;

-- Kalimantan Barat: 14
INSERT INTO cities (code, province_code, name) VALUES
  ('6101', '61', 'Kabupaten Sambas'),
  ('6102', '61', 'Kabupaten Mempawah'),
  ('6103', '61', 'Kabupaten Sanggau'),
  ('6104', '61', 'Kabupaten Ketapang'),
  ('6105', '61', 'Kabupaten Sintang'),
  ('6106', '61', 'Kabupaten Kapuas Hulu'),
  ('6107', '61', 'Kabupaten Bengkayang'),
  ('6108', '61', 'Kabupaten Landak'),
  ('6109', '61', 'Kabupaten Sekadau'),
  ('6110', '61', 'Kabupaten Melawi'),
  ('6111', '61', 'Kabupaten Kayong Utara'),
  ('6112', '61', 'Kabupaten Kubu Raya'),
  ('6171', '61', 'Kota Pontianak'),
  ('6172', '61', 'Kota Singkawang')
ON CONFLICT DO NOTHING;

-- Kalimantan Tengah: 14
INSERT INTO cities (code, province_code, name) VALUES
  ('6201', '62', 'Kabupaten Kotawaringin Barat'),
  ('6202', '62', 'Kabupaten Kotawaringin Timur'),
  ('6203', '62', 'Kabupaten Kapuas'),
  ('6204', '62', 'Kabupaten Barito Selatan'),
  ('6205', '62', 'Kabupaten Barito Utara'),
  ('6206', '62', 'Kabupaten Katingan'),
  ('6207', '62', 'Kabupaten Seruyan'),
  ('6208', '62', 'Kabupaten Sukamara'),
  ('6209', '62', 'Kabupaten Lamandau'),
  ('6210', '62', 'Kabupaten Gunung Mas'),
  ('6211', '62', 'Kabupaten Pulang Pisau'),
  ('6212', '62', 'Kabupaten Murung Raya'),
  ('6213', '62', 'Kabupaten Barito Timur'),
  ('6271', '62', 'Kota Palangkaraya')
ON CONFLICT DO NOTHING;

-- Kalimantan Selatan: 13
INSERT INTO cities (code, province_code, name) VALUES
  ('6301', '63', 'Kabupaten Tanah Laut'),
  ('6302', '63', 'Kabupaten Kotabaru'),
  ('6303', '63', 'Kabupaten Banjar'),
  ('6304', '63', 'Kabupaten Barito Kuala'),
  ('6305', '63', 'Kabupaten Tapin'),
  ('6306', '63', 'Kabupaten Hulu Sungai Selatan'),
  ('6307', '63', 'Kabupaten Hulu Sungai Tengah'),
  ('6308', '63', 'Kabupaten Hulu Sungai Utara'),
  ('6309', '63', 'Kabupaten Tabalong'),
  ('6310', '63', 'Kabupaten Tanah Bumbu'),
  ('6311', '63', 'Kabupaten Balangan'),
  ('6371', '63', 'Kota Banjarmasin'),
  ('6372', '63', 'Kota Banjarbaru')
ON CONFLICT DO NOTHING;

-- Kalimantan Timur: 10
INSERT INTO cities (code, province_code, name) VALUES
  ('6401', '64', 'Kabupaten Paser'),
  ('6402', '64', 'Kabupaten Kutai Kartanegara'),
  ('6403', '64', 'Kabupaten Berau'),
  ('6407', '64', 'Kabupaten Kutai Barat'),
  ('6408', '64', 'Kabupaten Kutai Timur'),
  ('6409', '64', 'Kabupaten Penajam Paser Utara'),
  ('6411', '64', 'Kabupaten Mahakam Ulu'),
  ('6471', '64', 'Kota Balikpapan'),
  ('6472', '64', 'Kota Samarinda'),
  ('6474', '64', 'Kota Bontang')
ON CONFLICT DO NOTHING;

-- Kalimantan Utara: 5
INSERT INTO cities (code, province_code, name) VALUES
  ('6501', '65', 'Kabupaten Bulungan'),
  ('6502', '65', 'Kabupaten Malinau'),
  ('6503', '65', 'Kabupaten Nunukan'),
  ('6504', '65', 'Kabupaten Tana Tidung'),
  ('6571', '65', 'Kota Tarakan')
ON CONFLICT DO NOTHING;

-- Sulawesi Utara: 15
INSERT INTO cities (code, province_code, name) VALUES
  ('7101', '71', 'Kabupaten Bolaang Mongondow'),
  ('7102', '71', 'Kabupaten Minahasa'),
  ('7103', '71', 'Kabupaten Kepulauan Sangihe'),
  ('7104', '71', 'Kabupaten Kepulauan Talaud'),
  ('7105', '71', 'Kabupaten Minahasa Selatan'),
  ('7106', '71', 'Kabupaten Minahasa Utara'),
  ('7107', '71', 'Kabupaten Minahasa Tenggara'),
  ('7108', '71', 'Kabupaten Bolaang Mongondow Utara'),
  ('7109', '71', 'Kabupaten Kep. Siau Tagulandang Biaro'),
  ('7110', '71', 'Kabupaten Bolaang Mongondow Timur'),
  ('7111', '71', 'Kabupaten Bolaang Mongondow Selatan'),
  ('7171', '71', 'Kota Manado'),
  ('7172', '71', 'Kota Bitung'),
  ('7173', '71', 'Kota Tomohon'),
  ('7174', '71', 'Kota Kotamobagu')
ON CONFLICT DO NOTHING;

-- Sulawesi Tengah: 13
INSERT INTO cities (code, province_code, name) VALUES
  ('7201', '72', 'Kabupaten Banggai'),
  ('7202', '72', 'Kabupaten Poso'),
  ('7203', '72', 'Kabupaten Donggala'),
  ('7204', '72', 'Kabupaten Toli-Toli'),
  ('7205', '72', 'Kabupaten Buol'),
  ('7206', '72', 'Kabupaten Morowali'),
  ('7207', '72', 'Kabupaten Banggai Kepulauan'),
  ('7208', '72', 'Kabupaten Parigi Moutong'),
  ('7209', '72', 'Kabupaten Tojo Una Una'),
  ('7210', '72', 'Kabupaten Sigi'),
  ('7211', '72', 'Kabupaten Banggai Laut'),
  ('7212', '72', 'Kabupaten Morowali Utara'),
  ('7271', '72', 'Kota Palu')
ON CONFLICT DO NOTHING;

-- Sulawesi Selatan: 24
INSERT INTO cities (code, province_code, name) VALUES
  ('7301', '73', 'Kabupaten Kepulauan Selayar'),
  ('7302', '73', 'Kabupaten Bulukumba'),
  ('7303', '73', 'Kabupaten Bantaeng'),
  ('7304', '73', 'Kabupaten Jeneponto'),
  ('7305', '73', 'Kabupaten Takalar'),
  ('7306', '73', 'Kabupaten Gowa'),
  ('7307', '73', 'Kabupaten Sinjai'),
  ('7308', '73', 'Kabupaten Bone'),
  ('7309', '73', 'Kabupaten Maros'),
  ('7310', '73', 'Kabupaten Pangkajene dan Kepulauan'),
  ('7311', '73', 'Kabupaten Barru'),
  ('7312', '73', 'Kabupaten Soppeng'),
  ('7313', '73', 'Kabupaten Wajo'),
  ('7314', '73', 'Kabupaten Sidenreng Rappang'),
  ('7315', '73', 'Kabupaten Pinrang'),
  ('7316', '73', 'Kabupaten Enrekang'),
  ('7317', '73', 'Kabupaten Luwu'),
  ('7318', '73', 'Kabupaten Tana Toraja'),
  ('7322', '73', 'Kabupaten Luwu Utara'),
  ('7324', '73', 'Kabupaten Luwu Timur'),
  ('7326', '73', 'Kabupaten Toraja Utara'),
  ('7371', '73', 'Kota Makassar'),
  ('7372', '73', 'Kota Parepare'),
  ('7373', '73', 'Kota Palopo')
ON CONFLICT DO NOTHING;

-- Sulawesi Tenggara: 17
INSERT INTO cities (code, province_code, name) VALUES
  ('7401', '74', 'Kabupaten Kolaka'),
  ('7402', '74', 'Kabupaten Konawe'),
  ('7403', '74', 'Kabupaten Muna'),
  ('7404', '74', 'Kabupaten Buton'),
  ('7405', '74', 'Kabupaten Konawe Selatan'),
  ('7406', '74', 'Kabupaten Bombana'),
  ('7407', '74', 'Kabupaten Wakatobi'),
  ('7408', '74', 'Kabupaten Kolaka Utara'),
  ('7409', '74', 'Kabupaten Konawe Utara'),
  ('7410', '74', 'Kabupaten Buton Utara'),
  ('7411', '74', 'Kabupaten Kolaka Timur'),
  ('7412', '74', 'Kabupaten Konawe Kepulauan'),
  ('7413', '74', 'Kabupaten Muna Barat'),
  ('7414', '74', 'Kabupaten Buton Tengah'),
  ('7415', '74', 'Kabupaten Buton Selatan'),
  ('7471', '74', 'Kota Kendari'),
  ('7472', '74', 'Kota Bau Bau')
ON CONFLICT DO NOTHING;

-- Gorontalo: 6
INSERT INTO cities (code, province_code, name) VALUES
  ('7501', '75', 'Kabupaten Gorontalo'),
  ('7502', '75', 'Kabupaten Boalemo'),
  ('7503', '75', 'Kabupaten Bone Bolango'),
  ('7504', '75', 'Kabupaten Pohuwato'),
  ('7505', '75', 'Kabupaten Gorontalo Utara'),
  ('7571', '75', 'Kota Gorontalo')
ON CONFLICT DO NOTHING;

-- Sulawesi Barat: 6
INSERT INTO cities (code, province_code, name) VALUES
  ('7601', '76', 'Kabupaten Pasangkayu'),
  ('7602', '76', 'Kabupaten Mamuju'),
  ('7603', '76', 'Kabupaten Mamasa'),
  ('7604', '76', 'Kabupaten Polewali Mandar'),
  ('7605', '76', 'Kabupaten Majene'),
  ('7606', '76', 'Kabupaten Mamuju Tengah')
ON CONFLICT DO NOTHING;

-- Maluku: 11
INSERT INTO cities (code, province_code, name) VALUES
  ('8101', '81', 'Kabupaten Maluku Tengah'),
  ('8102', '81', 'Kabupaten Maluku Tenggara'),
  ('8103', '81', 'Kabupaten Kepulauan Tanimbar'),
  ('8104', '81', 'Kabupaten Buru'),
  ('8105', '81', 'Kabupaten Seram Bagian Timur'),
  ('8106', '81', 'Kabupaten Seram Bagian Barat'),
  ('8107', '81', 'Kabupaten Kepulauan Aru'),
  ('8108', '81', 'Kabupaten Maluku Barat Daya'),
  ('8109', '81', 'Kabupaten Buru Selatan'),
  ('8171', '81', 'Kota Ambon'),
  ('8172', '81', 'Kota Tual')
ON CONFLICT DO NOTHING;

-- Maluku Utara: 10
INSERT INTO cities (code, province_code, name) VALUES
  ('8201', '82', 'Kabupaten Halmahera Barat'),
  ('8202', '82', 'Kabupaten Halmahera Tengah'),
  ('8203', '82', 'Kabupaten Halmahera Utara'),
  ('8204', '82', 'Kabupaten Halmahera Selatan'),
  ('8205', '82', 'Kabupaten Kepulauan Sula'),
  ('8206', '82', 'Kabupaten Halmahera Timur'),
  ('8207', '82', 'Kabupaten Pulau Morotai'),
  ('8208', '82', 'Kabupaten Pulau Taliabu'),
  ('8271', '82', 'Kota Ternate'),
  ('8272', '82', 'Kota Tidore Kepulauan')
ON CONFLICT DO NOTHING;

-- Papua: 9
INSERT INTO cities (code, province_code, name) VALUES
  ('9103', '91', 'Kabupaten Jayapura'),
  ('9105', '91', 'Kabupaten Kepulauan Yapen'),
  ('9106', '91', 'Kabupaten Biak Numfor'),
  ('9110', '91', 'Kabupaten Sarmi'),
  ('9111', '91', 'Kabupaten Keerom'),
  ('9115', '91', 'Kabupaten Waropen'),
  ('9119', '91', 'Kabupaten Supiori'),
  ('9120', '91', 'Kabupaten Mamberamo Raya'),
  ('9171', '91', 'Kota Jayapura')
ON CONFLICT DO NOTHING;

-- Papua Barat: 7
INSERT INTO cities (code, province_code, name) VALUES
  ('9202', '92', 'Kabupaten Manokwari'),
  ('9203', '92', 'Kabupaten Fak Fak'),
  ('9206', '92', 'Kabupaten Teluk Bintuni'),
  ('9207', '92', 'Kabupaten Teluk Wondama'),
  ('9208', '92', 'Kabupaten Kaimana'),
  ('9211', '92', 'Kabupaten Manokwari Selatan'),
  ('9212', '92', 'Kabupaten Pegunungan Arfak')
ON CONFLICT DO NOTHING;

-- Papua Selatan: 4
INSERT INTO cities (code, province_code, name) VALUES
  ('9301', '93', 'Kabupaten Merauke'),
  ('9302', '93', 'Kabupaten Boven Digoel'),
  ('9303', '93', 'Kabupaten Mappi'),
  ('9304', '93', 'Kabupaten Asmat')
ON CONFLICT DO NOTHING;

-- Papua Tengah: 8
INSERT INTO cities (code, province_code, name) VALUES
  ('9401', '94', 'Kabupaten Nabire'),
  ('9402', '94', 'Kabupaten Puncak Jaya'),
  ('9403', '94', 'Kabupaten Paniai'),
  ('9404', '94', 'Kabupaten Mimika'),
  ('9405', '94', 'Kabupaten Puncak'),
  ('9406', '94', 'Kabupaten Dogiyai'),
  ('9407', '94', 'Kabupaten Intan Jaya'),
  ('9408', '94', 'Kabupaten Deiyai')
ON CONFLICT DO NOTHING;

-- Papua Pegunungan: 8
INSERT INTO cities (code, province_code, name) VALUES
  ('9501', '95', 'Kabupaten Jayawijaya'),
  ('9502', '95', 'Kabupaten Pegunungan Bintang'),
  ('9503', '95', 'Kabupaten Yahukimo'),
  ('9504', '95', 'Kabupaten Tolikara'),
  ('9505', '95', 'Kabupaten Mamberamo Tengah'),
  ('9506', '95', 'Kabupaten Yalimo'),
  ('9507', '95', 'Kabupaten Lanny Jaya'),
  ('9508', '95', 'Kabupaten Nduga')
ON CONFLICT DO NOTHING;

-- Papua Barat Daya: 6
INSERT INTO cities (code, province_code, name) VALUES
  ('9601', '96', 'Kabupaten Sorong'),
  ('9602', '96', 'Kabupaten Sorong Selatan'),
  ('9603', '96', 'Kabupaten Raja Ampat'),
  ('9604', '96', 'Kabupaten Tambrauw'),
  ('9605', '96', 'Kabupaten Maybrat'),
  ('9671', '96', 'Kota Sorong')
ON CONFLICT DO NOTHING;
