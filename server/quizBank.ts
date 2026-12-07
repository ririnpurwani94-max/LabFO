export interface QuizQuestionServer {
  id: string;
  number: number;
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const WIRELESS_QUIZ_BANK: QuizQuestionServer[] = [
  {
    id: 'jn-01',
    number: 1,
    topic: 'Standar IEEE 802.11',
    question:
      'Standar jaringan nirkabel IEEE 802.11ax yang juga dikenal sebagai Wi-Fi 6 mampu bekerja pada pita frekuensi ganda (2,4 GHz dan 5 GHz) dengan teknologi modulasi utama berupa...',
    options: [
      'OFDMA dan 1024-QAM untuk meningkatkan efisiensi multi-perangkat',
      'DSSS (Direct Sequence Spread Spectrum) dengan kecepatan maksimal 11 Mbps',
      'Token Ring wireless dengan topologi cincin tertutup',
      'FDMA analog pada saluran VHF 150 MHz',
      'FHSS (Frequency Hopping Spread Spectrum) dengan kecepatan maksimal 2 Mbps',
    ],
    correctIndex: 0,
    explanation:
      'Wi-Fi 6 (IEEE 802.11ax) menggunakan OFDMA (Orthogonal Frequency Division Multiple Access) dan 1024-QAM untuk efisiensi tinggi pada lingkungan padat perangkat.',
  },
  {
    id: 'jn-02',
    number: 2,
    topic: 'Kanal Frekuensi 2,4 GHz',
    question:
      'Pada pita frekuensi 2,4 GHz, tiga kanal (channel) yang tidak saling tumpang tindih (non-overlapping) dan direkomendasikan untuk pemasangan multi-Access Point adalah...',
    options: [
      'Channel 1, 2, dan 3',
      'Channel 1, 6, dan 11',
      'Channel 3, 7, dan 12',
      'Channel 2, 5, dan 9',
      'Channel 4, 8, dan 10',
    ],
    correctIndex: 1,
    explanation:
      'Setiap channel 2,4 GHz memiliki lebar 22 MHz dengan jarak antar-pusat 5 MHz, sehingga hanya Channel 1, 6, dan 11 yang benar-benar bebas interferensi tumpang tindih.',
  },
  {
    id: 'jn-03',
    number: 3,
    topic: 'Karakteristik Antena',
    question:
      'Seorang teknisi TJKT diminta memasang Access Point di tengah aula sekolah berbentuk persegi agar sinyal menyebar merata ke segala arah horizontal (360°). Jenis antena yang paling tepat digunakan adalah...',
    options: [
      'Antena Grid Parabolic',
      'Antena Yagi Directional',
      'Antena Omnidirectional',
      'Antena Dish Point-to-Point',
      'Antena Sektoral 90°',
    ],
    correctIndex: 2,
    explanation:
      'Antena omnidirectional memancarkan pola radiasi 360 derajat secara horizontal, ideal untuk titik pusat ruangan seperti aula atau koridor terbuka.',
  },
  {
    id: 'jn-04',
    number: 4,
    topic: 'Topologi Point-to-Point (PtP)',
    question:
      'Untuk menghubungkan jaringan internet antar dua gedung sekolah yang berjarak 1,5 km tanpa kabel fiber optik, arsitektur jaringan nirkabel dan antena yang paling efisien adalah...',
    options: [
      'Topologi Point-to-Point menggunakan sepasang antena directional (misal Grid atau Dish) dengan Line of Sight',
      'Topologi Ad-Hoc menggunakan kartu Wi-Fi laptop standar',
      'Topologi Hotspot menggunakan antena omnidirectional 2 dBi di dalam lemari besi',
      'Topologi Bluetooth Mesh untuk jarak antar-gedung',
      'Topologi NFC Peer-to-Peer melalui dinding beton',
    ],
    correctIndex: 0,
    explanation:
      'Tautan Point-to-Point (PtP) jarak jauh membutuhkan antena directional ber-gain tinggi dan jalur pandang bebas hambatan (Line of Sight).',
  },
  {
    id: 'jn-05',
    number: 5,
    topic: 'Line of Sight & Fresnel Zone',
    question:
      'Dalam perencanaan tautan nirkabel luar ruang (outdoor), area elipsoid di antara pemancar dan penerima yang harus dijaga minimal 60% bebas dari halangan fisik seperti pepohonan atau atap bangunan disebut...',
    options: [
      'Subnet Masking Zone',
      'Fresnel Zone',
      'Collision Domain',
      'Guard Interval Area',
      'Broadcast Domain Zone',
    ],
    correctIndex: 1,
    explanation:
      'Fresnel Zone adalah zona berbentuk elips di sekitar garis pandang lurus (LoS); gangguan pada zona ini menyebabkan pelemahan dan pantulan fasa sinyal.',
  },
  {
    id: 'jn-06',
    number: 6,
    topic: 'Power over Ethernet (PoE)',
    question:
      'Saat memasang Access Point di plafon kelas yang jauh dari stopkontak listrik, teknisi menggunakan teknologi PoE (IEEE 802.3af/at). Fungsi utama PoE pada instalasi tersebut adalah...',
    options: [
      'Mengubah sinyal radio 5 GHz menjadi gelombang inframerah',
      'Menggabungkan jalur data jaringan dan suplai daya listrik DC melalui satu kabel UTP/STP',
      'Meningkatkan kapasitas RAM perangkat Access Point secara otomatis',
      'Menggantikan fungsi router DHCP server di jaringan lokal',
      'Menghilangkan kebutuhan alamat IP pada perangkat Access Point',
    ],
    correctIndex: 1,
    explanation:
      'Power over Ethernet (PoE) menyalurkan daya listrik dan data Ethernet sekaligus melalui kabel twisted-pair sehingga instalasi di plafon lebih rapi dan aman.',
  },
  {
    id: 'jn-07',
    number: 7,
    topic: 'Keamanan Jaringan Nirkabel',
    question:
      'Protokol keamanan Wi-Fi modern yang menggantikan WPA2 dengan enkripsi lebih kuat, perlindungan terhadap serangan brute-force offline melalui SAE (Simultaneous Authentication of Equals), serta Forward Secrecy adalah...',
    options: [
      'WEP 64-bit',
      'WPA-TKIP',
      'WPA3',
      'Open System Authentication tanpa enkripsi',
      'WEP 128-bit dengan Static Key',
    ],
    correctIndex: 2,
    explanation:
      'WPA3 memperkenalkan SAE (Simultaneous Authentication of Equals) yang menggantikan PSK empat arah WPA2 agar tahan terhadap serangan tebak sandi luring.',
  },
  {
    id: 'jn-08',
    number: 8,
    topic: 'Analisis Kekuatan Sinyal (RSSI)',
    question:
      'Pada hasil site survey ruangan laboratorium komputer, terukur nilai kekuatan sinyal (RSSI) sebesar -52 dBm pada satu titik dan -86 dBm di sudut ruangan lain. Pernyataan yang benar mengenai kondisi tersebut adalah...',
    options: [
      'Sinyal -86 dBm jauh lebih kuat daripada -52 dBm',
      'Sinyal -52 dBm menunjukkan kualitas penerimaan sangat baik, sedangkan -86 dBm tergolong sangat lemah dan rentan putus',
      'Kedua nilai tersebut menunjukkan koneksi terputus total',
      'Nilai dBm positif selalu lebih rendah dari nilai negatif',
      'Sinyal -86 dBm hanya terjadi pada kabel fiber optik',
    ],
    correctIndex: 1,
    explanation:
      'Pada skala dBm negatif, angka yang mendekati 0 berarti sinyal lebih kuat. Nilai -50 hingga -65 dBm sangat baik, sedangkan di bawah -80 dBm sangat lemah.',
  },
  {
    id: 'jn-09',
    number: 9,
    topic: 'Perbandingan 2,4 GHz vs 5 GHz',
    question:
      'Mengapa pita frekuensi 5 GHz lebih cocok untuk ruang kelas dengan kebutuhan video streaming berkecepatan tinggi, meskipun jangkauannya lebih pendek dibanding 2,4 GHz?',
    options: [
      'Karena 5 GHz dapat menembus dinding beton lebih jauh tanpa redaman',
      'Karena 5 GHz menyediakan lebih banyak kanal non-overlapping dan lebar kanal lebih besar sehingga minim interferensi',
      'Karena 5 GHz tidak membutuhkan antena pada perangkat penerima',
      'Karena 5 GHz hanya menggunakan standar 802.11b',
      'Karena 5 GHz bekerja tanpa menggunakan gelombang elektromagnetik',
    ],
    correctIndex: 1,
    explanation:
      'Pita 5 GHz memiliki banyak kanal bebas tumpang tindih serta dukungan lebar kanal 40/80/160 MHz sehingga throughput jauh lebih tinggi dan minim interferensi.',
  },
  {
    id: 'jn-10',
    number: 10,
    topic: 'Mode Operasi Access Point',
    question:
      'Jika sebuah perangkat nirkabel dikonfigurasi untuk menerima sinyal Wi-Fi dari Access Point utama lalu meneruskannya kembali ke perangkat berkabel melalui port LAN, mode operasi yang digunakan adalah...',
    options: [
      'Mode AP Bridge / Station Client',
      'Mode Captive Portal Billing',
      'Mode Rogue AP Scanner',
      'Mode DNS Resolver Only',
      'Mode Standalone Hotspot Server',
    ],
    correctIndex: 0,
    explanation:
      'Mode Station / Client Bridge memungkinkan radio nirkabel bertindak sebagai klien dari AP induk dan menjembatani koneksi ke antarmuka Ethernet lokal.',
  },
  {
    id: 'jn-11',
    number: 11,
    topic: 'Manajemen SSID dan VLAN',
    question:
      'Di lingkungan SMK, guru menginginkan satu Access Point fisik memancarkan dua nama jaringan berbeda: "SMK-GURU" dan "SMK-SISWA" dengan segmen IP dan hak akses terpisah. Fitur yang harus dikonfigurasi adalah...',
    options: [
      'Multi-SSID yang dipetakan ke VLAN ID berbeda (802.1Q)',
      'Menonaktifkan DHCP Server dan menyamakan alamat MAC',
      'Mengaktifkan mode Ad-Hoc pada seluruh komputer siswa',
      'Mengubah kabel UTP menjadi kabel koaksial',
      'Menurunkan daya pancar (TX Power) menjadi 1 dBm',
    ],
    correctIndex: 0,
    explanation:
      'Pemetaan Multi-SSID ke VLAN 802.1Q memisahkan lalu lintas jaringan guru dan siswa secara logis pada satu perangkat Access Point fisik.',
  },
  {
    id: 'jn-12',
    number: 12,
    topic: 'Gain Antena dan Link Budget',
    question:
      'Dalam perhitungan Link Budget instalasi jaringan nirkabel luar ruang, satuan penguatan daya pancar antena relatif terhadap antena isotropik ideal dinyatakan dalam...',
    options: [
      'Mbps (Megabits per second)',
      'dBi (decibel isotropic)',
      'Ohm (Ω)',
      'Hz (Hertz)',
      'Volt (V)',
    ],
    correctIndex: 1,
    explanation:
      'Penguatan (gain) antena diukur dalam satuan dBi, yaitu perbandingan penguatan daya radiasi terhadap radiator isotropik teoretis.',
  },
  {
    id: 'jn-13',
    number: 13,
    topic: 'Dynamic Host Configuration Protocol (DHCP)',
    question:
      'Setelah siswa berhasil terhubung ke SSID laboratorium dengan kata sandi yang benar, perangkat siswa mendapatkan alamat IP 169.254.x.x (APIPA) dan tidak dapat mengakses jaringan. Penyebab paling umum kondisi ini adalah...',
    options: [
      'Layanan DHCP Server tidak aktif atau tidak terjangkau dari VLAN SSID tersebut',
      'Monitor komputer siswa menggunakan resolusi terlalu tinggi',
      'Frekuensi Wi-Fi terlalu dekat dengan 5 GHz',
      'Kabel HDMI pada proyektor kelas belum terpasang',
      'Baterai CMOS pada motherboard Access Point habis',
    ],
    correctIndex: 0,
    explanation:
      'Alamat 169.254.x.x (APIPA) menandakan klien gagal memperoleh konfigurasi IP otomatis dari DHCP Server.',
  },
  {
    id: 'jn-14',
    number: 14,
    topic: 'Lebar Kanal (Channel Width)',
    question:
      'Pada area padat yang memiliki banyak Access Point berdekatan di pita 2,4 GHz, pemilihan lebar kanal (channel width) yang paling bijaksana untuk mencegah interferensi antar-AP adalah...',
    options: [
      '80 MHz pada seluruh Access Point 2,4 GHz',
      '20 MHz agar jarak antar-kanal non-overlapping tetap terjaga',
      '160 MHz agar sinyal menyatu dengan channel tetangga',
      '100 MHz pada mode 802.11a',
      '40 MHz pada setiap kanal bersebelahan secara bersamaan',
    ],
    correctIndex: 1,
    explanation:
      'Pada pita 2,4 GHz yang sempit, penggunaan channel width 20 MHz menjaga pemisahan kanal 1, 6, dan 11 agar tidak saling mengganggu.',
  },
  {
    id: 'jn-15',
    number: 15,
    topic: 'Troubleshooting & Site Survey',
    question:
      'Langkah pertama yang sistematis dalam prosedur perawatan dan troubleshooting ketika koneksi Wi-Fi siswa mendadak lambat di jam pelajaran praktik adalah...',
    options: [
      'Langsung mengganti seluruh kabel optik gedung tanpa pengukuran',
      'Memeriksa utilitas kanal (channel interference), jumlah klien aktif per AP, nilai SNR/RSSI, serta log perangkat Access Point',
      'Menghapus seluruh akun siswa dari database sekolah',
      'Mengubah metode enkripsi dari WPA2 menjadi Open tanpa kata sandi',
      'Mematikan seluruh switch jaringan di ruang server selama satu minggu',
    ],
    correctIndex: 1,
    explanation:
      'Troubleshooting jaringan nirkabel diawali dengan pemeriksaan interferensi kanal, kepadatan klien terhubung, kualitas SNR/RSSI, dan log status Access Point.',
  },
];
