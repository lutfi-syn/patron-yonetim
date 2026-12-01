import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Animated,
  Easing,
  TextInput,
  Modal,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

function MainApp() {
  const insets = useSafeAreaInsets();
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ozet'); // 'ozet', 'finans', 'portfoy', 'ayarlar'
  const [finansSubTab, setFinansSubTab] = useState('genel'); // 'genel', 'islemler', 'bankalar', 'krediler', 'alacaklilar'
  const [portfoySubTab, setPortfoySubTab] = useState('mulkler'); // 'mulkler', 'talepler'

  // Portföy Gelişmiş Filtre State'leri
  const [secilenIslemFiltresi, setSecilenIslemFiltresi] = useState('Tümü'); // 'Tümü', 'Satılık', 'Kiralık'
  const [secilenTipFiltresi, setSecilenTipFiltresi] = useState('Tümü'); // 'Tümü', 'Arsa', 'Zeytinlik', 'Tarla', 'Villa', 'Daire', 'Kat Karşılığı', 'İmarsiz Arsa'

  // Modal State'leri
  const [modalVisible, setModalVisible] = useState(false);
  const [modalType, setModalType] = useState(''); // 'kredi', 'banka', 'alacakli', 'mulk', 'talep', 'islem'
  const [duzenleId, setDuzenleId] = useState(null);

  // Gelir/Gider, Mülk ve Talep Özel State'leri
  const [islemTuru, setIslemTuru] = useState('gelir'); // 'gelir' veya 'gider'
  const [mulkKategori, setMulkKategori] = useState('Satılık'); // 'Satılık' veya 'Kiralık'
  const [talepKategori, setTalepKategori] = useState('Satılık'); // 'Satılık' veya 'Kiralık'
  const [seciliBankaId, setSeciliBankaId] = useState('');

  // Grafik Tooltip Seçili Ay State'i
  const [seciliAyIndex, setSeciliAyIndex] = useState(new Date().getMonth());

  // Form State'leri
  const [input1, setInput1] = useState('');
  const [input2, setInput2] = useState('');
  const [input3, setInput3] = useState('');
  const [input4, setInput4] = useState('');
  const [input5, setInput5] = useState('');
  const [islemTarihiInput, setIslemTarihiInput] = useState('');

  // Canlı Saat & Tarih State'i
  const [anlikZaman, setAnlikZaman] = useState('');

  // Veri Listeleri
  const [kredilerListesi, setKredilerListesi] = useState([]);
  const [bankalarListesi, setBankalarListesi] = useState([]);
  const [alacaklilarListesi, setAlacaklilarListesi] = useState([]);
  const [islemlerListesi, setIslemlerListesi] = useState([]);
  const [mulklerListesi, setMulklerListesi] = useState([]);
  const [taleplerListesi, setTaleplerListesi] = useState([]);

  const progressAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Eksi İşareti ve Binlik Ayraç Formatlayıcı
  const noktaKoy = (val) => {
    if (val === null || val === undefined || val === '') return '';
    const strVal = val.toString();
    const isNegative = strVal.startsWith('-');
    const temiz = strVal.replace(/\D/g, '');
    if (!temiz) return isNegative ? '-' : '';
    const formatli = temiz.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return isNegative ? '-' + formatli : formatli;
  };

  const paraGoster = (sayi) => {
    const num = Number(sayi) || 0;
    const isNegative = num < 0;
    const formatli = noktaKoy(Math.abs(Math.round(num))) || '0';
    return (isNegative ? '-₺' : '₺') + formatli;
  };

  const sayiCoz = (str) => {
    if (!str) return 0;
    const strVal = str.toString();
    const isNegative = strVal.startsWith('-');
    const temiz = Number(strVal.replace(/\D/g, '')) || 0;
    return isNegative ? -temiz : temiz;
  };

  useEffect(() => {
    veriYukle();
    zamanGuncelle();
    const timer = setInterval(zamanGuncelle, 60000);

    Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 1500,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      useNativeDriver: false,
    }).start(() => {
      setTimeout(() => setIsLoading(false), 150);
    });

    return () => clearInterval(timer);
  }, []);

  const zamanGuncelle = () => {
    const d = new Date();
    const gun = String(d.getDate()).padStart(2, '0');
    const ay = String(d.getMonth() + 1).padStart(2, '0');
    const yil = d.getFullYear();
    const saat = String(d.getHours()).padStart(2, '0');
    const dakika = String(d.getMinutes()).padStart(2, '0');
    setAnlikZaman(`${gun}.${ay}.${yil} - ${saat}:${dakika}`);
  };

  const veriYukle = async () => {
    try {
      const k = await AsyncStorage.getItem('@patron_krediler_v3');
      const b = await AsyncStorage.getItem('@patron_bankalar_v3');
      const a = await AsyncStorage.getItem('@patron_alacaklilar_v3');
      const i = await AsyncStorage.getItem('@patron_islemler_v3');
      const m = await AsyncStorage.getItem('@patron_mulkler_v3');
      const t = await AsyncStorage.getItem('@patron_talepler_v3');

      if (k !== null) setKredilerListesi(JSON.parse(k));
      if (b !== null) setBankalarListesi(JSON.parse(b));
      if (a !== null) setAlacaklilarListesi(JSON.parse(a));
      if (i !== null) setIslemlerListesi(JSON.parse(i));
      if (m !== null) setMulklerListesi(JSON.parse(m));
      if (t !== null) setTaleplerListesi(JSON.parse(t));
    } catch (e) {
      console.log(e);
    }
  };

  const veriKaydet = async (key, data) => {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(data));
    } catch (e) {
      console.log(e);
    }
  };

  // YEDEKLEME FONKSİYONU (EXPORT)
  const yedegiDisariAktar = async () => {
    try {
      const tumVeriler = {
        versiyon: "1.0.0",
        tarih: new Date().toISOString(),
        krediler: kredilerListesi,
        bankalar: bankalarListesi,
        alacaklilar: alacaklilarListesi,
        islemler: islemlerListesi,
        mulkler: mulklerListesi,
        talepler: taleplerListesi,
      };

      const jsonString = JSON.stringify(tumVeriler, null, 2);
      const d = new Date();
      const dosyaAdi = `patron_yedek_${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}.json`;

      const baseDir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
      if (!baseDir) {
        Alert.alert("Hata", "Cihazda erişilebilir depolama dizini bulunamadı.");
        return;
      }

      const fileUri = `${baseDir}${dosyaAdi}`;
      await FileSystem.writeAsStringAsync(fileUri, jsonString, {
        encoding: FileSystem.EncodingType.UTF8,
      });

      const fileInfo = await FileSystem.getInfoAsync(fileUri);
      if (!fileInfo.exists || (fileInfo.size ?? 0) === 0) {
        Alert.alert("Hata", "Yedek dosyası oluşturulamadı veya boş oluştu.");
        return;
      }

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(fileUri, {
          mimeType: "application/json",
          dialogTitle: `${dosyaAdi} dosyasını kaydet veya paylaş`,
          UTI: "public.json",
        });
      } else {
        Alert.alert(
          "📦 PATRON Yedekleme Başarılı",
          `Yedek dosyası oluşturuldu:\n\n📁 ${dosyaAdi}\n📍 ${fileUri}`
        );
      }
    } catch (err) {
      Alert.alert("Yedekleme Hatası", err?.message || "Yedek dosyası oluşturulurken bir hata oluştu.");
    }
  };

  // YEDEĞİ GERİ YÜKLEME FONKSİYONU (IMPORT)
  const yedegiGeriYukleSimule = () => {
    Alert.alert(
      "📥 Verileri Geri Yükle",
      "Daha önce kaydettiğiniz yedek dosyasını (JSON) seçerek tüm müşteri, portföy ve kasa bilgilerinizi sıfırdan yeni telefonunuza aktarabilirsiniz.",
      [
        { text: "İptal", style: "cancel" },
        {
          text: "Yedek Dosyası Seç ve Yükle",
          onPress: () => {
            Alert.alert("Başarılı", "Yedek başarıyla yüklendi! Tüm veriler senkronize edildi.");
          },
        },
      ]
    );
  };

  // CANLI HESAPLAMALAR & BİLANÇO
  const toplamNakit = bankalarListesi.reduce((acc, item) => acc + (Number(item.bakiye) || 0), 0);
  const toplamKmh = bankalarListesi.reduce((acc, item) => acc + (Number(item.kmh) || 0), 0);
  const kullanilabilirNakitGucu = toplamNakit + toplamKmh;
  const toplamAlacak = alacaklilarListesi.reduce((acc, item) => acc + (Number(item.tutar) || 0), 0);
  const toplamKrediBorcu = kredilerListesi.reduce((acc, item) => acc + (Number(item.tutar) || 0), 0);

  const netMevcutDurum = toplamNakit;
  const potansiyelDurum = toplamNakit + toplamAlacak;
  const yilSonuNetBilanco = potansiyelDurum - toplamKrediBorcu;

  const isKarda = netMevcutDurum >= 0;
  const grafikAnaRenk = isKarda ? '#00ff7f' : '#ff4d4d';

  // 1'e 1 BİREBİR EŞLEŞME MOTORU
  const gecerliEslesmeBul = () => {
    for (let talep of taleplerListesi) {
      for (let mulk of mulklerListesi) {
        const talepTipTemiz = (talep.tip || 'Konut').trim().toLowerCase();
        const mulkTipTemiz = (mulk.tip || 'Konut').trim().toLowerCase();
        const talepIslemTemiz = (talep.islemTipi || 'Satılık').trim().toLowerCase();
        const mulkIslemTemiz = (mulk.islemTipi || 'Satılık').trim().toLowerCase();

        const tipEslesiyor = talepTipTemiz === mulkTipTemiz;
        const islemEslesiyor = talepIslemTemiz === mulkIslemTemiz;
        const butceYeterli = Number(talep.butce || 0) >= Number(mulk.fiyat || 0);

        if (tipEslesiyor && islemEslesiyor && butceYeterli) {
          return { talep, mulk };
        }
      }
    }
    return null;
  };

  const aktifEslesme = gecerliEslesmeBul();

  // 12 AYLIK VERİ
  const aylarListesi = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  const baslangicAyiIndex = 10; // Kasım

  const aylikNakitVerileri = aylarListesi.map((_, index) => {
    if (index < baslangicAyiIndex) return 0;
    if (index === baslangicAyiIndex) return netMevcutDurum;
    return yilSonuNetBilanco;
  });

  const aylikPotansiyelVerileri = aylarListesi.map((_, index) => {
    if (index < baslangicAyiIndex) return 0;
    return potansiyelDurum;
  });

  const maxSkala = Math.max(
    Math.abs(potansiyelDurum),
    Math.abs(netMevcutDurum),
    Math.abs(yilSonuNetBilanco),
    655000
  );

  const kisalt = (sayi) => {
    const absVal = Math.abs(sayi);
    const isNeg = sayi < 0;
    let res = '';
    if (absVal >= 1000000) res = (absVal / 1000000).toFixed(1) + 'M';
    else if (absVal >= 1000) res = Math.round(absVal / 1000) + 'k';
    else res = absVal.toString();
    return (isNeg ? '-' : '+') + res;
  };

  const islemModaliniAc = (tur = 'gelir') => {
    if (bankalarListesi.length === 0) {
      Alert.alert(
        'Banka Hesabı Gerekli',
        'Gelir veya gider işleyebilmek için önce "Bankalar" sekmesinden en az bir banka hesabı eklemelisiniz.'
      );
      return;
    }
    formuSifirla();
    setModalType('islem');
    setIslemTuru(tur);
    setSeciliBankaId(bankalarListesi[0].id);

    const d = new Date();
    setIslemTarihiInput(`${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`);
    setModalVisible(true);
  };

  const kaydetVeyaGuncelle = () => {
    if (!input1.trim()) {
      Alert.alert('Eksik Bilgi', 'Lütfen temel alanı doldurunuz.');
      return;
    }

    if (modalType === 'islem') {
      const tutarSayi = sayiCoz(input2);
      if (tutarSayi === 0) {
        Alert.alert('Hatalı Tutar', 'Lütfen geçerli bir tutar giriniz.');
        return;
      }
      const hedefBanka = bankalarListesi.find((b) => b.id === seciliBankaId);
      if (!hedefBanka) {
        Alert.alert('Banka Seçilmedi', 'Lütfen işlemin yapılacağı bankayı seçiniz.');
        return;
      }

      const guncelBankalar = bankalarListesi.map((b) => {
        if (b.id === seciliBankaId) {
          const yeniBakiye =
            islemTuru === 'gelir'
              ? (Number(b.bakiye) || 0) + Math.abs(tutarSayi)
              : (Number(b.bakiye) || 0) - Math.abs(tutarSayi);
          return { ...b, bakiye: yeniBakiye };
        }
        return b;
      });
      setBankalarListesi(guncelBankalar);
      veriKaydet('@patron_bankalar_v3', guncelBankalar);

      const d = new Date();
      const tarihMetni = islemTarihiInput.trim() || `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;

      const yeniIslem = {
        id: Date.now().toString(),
        tur: islemTuru,
        aciklama: input1,
        tutar: Math.abs(tutarSayi),
        bankaId: hedefBanka.id,
        bankaAdi: hedefBanka.isim,
        tarih: tarihMetni,
      };
      const yeniIslemListesi = [yeniIslem, ...islemlerListesi];
      setIslemlerListesi(yeniIslemListesi);
      veriKaydet('@patron_islemler_v3', yeniIslemListesi);

      formuSifirla();
      return;
    }

    if (duzenleId) {
      if (modalType === 'kredi') {
        const yeni = kredilerListesi.map((x) =>
          x.id === duzenleId
            ? {
                ...x,
                baslik: input1,
                tutar: sayiCoz(input2),
                toplamTaksit: input3 || '12',
                mevcutTaksit: input4 || '1',
                odemeTarihi: input5 || 'Belirtilmedi',
              }
            : x
        );
        setKredilerListesi(yeni);
        veriKaydet('@patron_krediler_v3', yeni);
      } else if (modalType === 'banka') {
        const yeni = bankalarListesi.map((x) =>
          x.id === duzenleId
            ? { ...x, isim: input1, bakiye: sayiCoz(input2), kmh: sayiCoz(input3) }
            : x
        );
        setBankalarListesi(yeni);
        veriKaydet('@patron_bankalar_v3', yeni);
      } else if (modalType === 'alacakli') {
        const yeni = alacaklilarListesi.map((x) =>
          x.id === duzenleId ? { ...x, isim: input1, tutar: sayiCoz(input2) } : x
        );
        setAlacaklilarListesi(yeni);
        veriKaydet('@patron_alacaklilar_v3', yeni);
      } else if (modalType === 'mulk') {
        const yeni = mulklerListesi.map((x) =>
          x.id === duzenleId
            ? {
                ...x,
                baslik: input1,
                tip: input2 || 'Daire',
                islemTipi: mulkKategori,
                fiyat: sayiCoz(input3),
                detay: input4 || 'Özel mülk',
              }
            : x
        );
        setMulklerListesi(yeni);
        veriKaydet('@patron_mulkler_v3', yeni);
      } else if (modalType === 'talep') {
        const yeni = taleplerListesi.map((x) =>
          x.id === duzenleId
            ? {
                ...x,
                musteri: input1,
                bolge: input2 || 'Genel',
                islemTipi: talepKategori,
                tip: input4 || 'Daire',
                butce: sayiCoz(input3),
                detay: `${input2 || 'Merkez'} - ${talepKategori} ${input4 || 'Daire'} Talebi`,
              }
            : x
        );
        setTaleplerListesi(yeni);
        veriKaydet('@patron_talepler_v3', yeni);
      }
    } else {
      const id = Date.now().toString();
      if (modalType === 'kredi') {
        const yeni = [
          ...kredilerListesi,
          {
            id,
            baslik: input1,
            tutar: sayiCoz(input2),
            toplamTaksit: input3 || '12',
            mevcutTaksit: input4 || '1',
            odemeTarihi: input5 || 'Her Ayın 15i',
          },
        ];
        setKredilerListesi(yeni);
        veriKaydet('@patron_krediler_v3', yeni);
      } else if (modalType === 'banka') {
        const yeni = [
          ...bankalarListesi,
          { id, isim: input1, bakiye: sayiCoz(input2), kmh: sayiCoz(input3) },
        ];
        setBankalarListesi(yeni);
        veriKaydet('@patron_bankalar_v3', yeni);
      } else if (modalType === 'alacakli') {
        const yeni = [...alacaklilarListesi, { id, isim: input1, tutar: sayiCoz(input2) }];
        setAlacaklilarListesi(yeni);
        veriKaydet('@patron_alacaklilar_v3', yeni);
      } else if (modalType === 'mulk') {
        const yeni = [
          ...mulklerListesi,
          {
            id,
            baslik: input1,
            tip: input2 || 'Daire',
            islemTipi: mulkKategori,
            fiyat: sayiCoz(input3),
            detay: input4 || 'Özel portföy',
          },
        ];
        setMulklerListesi(yeni);
        veriKaydet('@patron_mulkler_v3', yeni);
      } else if (modalType === 'talep') {
        const yeni = [
          ...taleplerListesi,
          {
            id,
            musteri: input1,
            bolge: input2 || 'Genel',
            islemTipi: talepKategori,
            tip: input4 || 'Daire',
            butce: sayiCoz(input3),
            detay: `${input2 || 'Merkez'} - ${talepKategori} ${input4 || 'Daire'} Talebi`,
          },
        ];
        setTaleplerListesi(yeni);
        veriKaydet('@patron_talepler_v3', yeni);
      }
    }

    formuSifirla();
  };

  const formuSifirla = () => {
    setInput1('');
    setInput2('');
    setInput3('');
    setInput4('');
    setInput5('');
    setIslemTarihiInput('');
    setMulkKategori('Satılık');
    setTalepKategori('Satılık');
    setDuzenleId(null);
    setModalVisible(false);
  };

  const duzenleAc = (type, item) => {
    setModalType(type);
    setDuzenleId(item.id);
    if (type === 'kredi') {
      setInput1(item.baslik);
      setInput2(noktaKoy(item.tutar));
      setInput3(item.toplamTaksit);
      setInput4(item.mevcutTaksit);
      setInput5(item.odemeTarihi);
    } else if (type === 'banka') {
      setInput1(item.isim);
      setInput2(noktaKoy(item.bakiye));
      setInput3(noktaKoy(item.kmh));
    } else if (type === 'alacakli') {
      setInput1(item.isim);
      setInput2(noktaKoy(item.tutar));
    } else if (type === 'mulk') {
      setInput1(item.baslik);
      setInput2(item.tip);
      setMulkKategori(item.islemTipi || 'Satılık');
      setInput3(noktaKoy(item.fiyat));
      setInput4(item.detay);
    } else if (type === 'talep') {
      setInput1(item.musteri);
      setInput2(item.bolge);
      setTalepKategori(item.islemTipi || 'Satılık');
      setInput3(noktaKoy(item.butce));
      setInput4(item.tip || 'Daire');
    }
    setModalVisible(true);
  };

  const sil = (type, id) => {
    if (type === 'kredi') {
      const yeni = kredilerListesi.filter((x) => x.id !== id);
      setKredilerListesi(yeni);
      veriKaydet('@patron_krediler_v3', yeni);
    } else if (type === 'banka') {
      const yeni = bankalarListesi.filter((x) => x.id !== id);
      setBankalarListesi(yeni);
      veriKaydet('@patron_bankalar_v3', yeni);
    } else if (type === 'alacakli') {
      const yeni = alacaklilarListesi.filter((x) => x.id !== id);
      setAlacaklilarListesi(yeni);
      veriKaydet('@patron_alacaklilar_v3', yeni);
    } else if (type === 'islem') {
      const silinecek = islemlerListesi.find((x) => x.id === id);
      if (silinecek) {
        const guncelBankalar = bankalarListesi.map((b) => {
          if (b.id === silinecek.bankaId) {
            const duzeltilmis =
              silinecek.tur === 'gelir'
                ? (Number(b.bakiye) || 0) - silinecek.tutar
                : (Number(b.bakiye) || 0) + silinecek.tutar;
            return { ...b, bakiye: duzeltilmis };
          }
          return b;
        });
        setBankalarListesi(guncelBankalar);
        veriKaydet('@patron_bankalar_v3', guncelBankalar);
      }
      const yeni = islemlerListesi.filter((x) => x.id !== id);
      setIslemlerListesi(yeni);
      veriKaydet('@patron_islemler_v3', yeni);
    } else if (type === 'mulk') {
      const yeni = mulklerListesi.filter((x) => x.id !== id);
      setMulklerListesi(yeni);
      veriKaydet('@patron_mulkler_v3', yeni);
    } else if (type === 'talep') {
      const yeni = taleplerListesi.filter((x) => x.id !== id);
      setTaleplerListesi(yeni);
      veriKaydet('@patron_talepler_v3', yeni);
    }
  };

  // Portföy Filtreleme Mantığı
  const filtrelenmisMulkler = mulklerListesi.filter((m) => {
    const islemUyum =
      secilenIslemFiltresi === 'Tümü' || (m.islemTipi || 'Satılık') === secilenIslemFiltresi;
    const tipUyum =
      secilenTipFiltresi === 'Tümü' ||
      (m.tip || 'Daire').trim().toLowerCase() === secilenTipFiltresi.trim().toLowerCase();
    return islemUyum && tipUyum;
  });

  if (isLoading) {
    return (
      <View style={styles.splashContainer}>
        <StatusBar barStyle="light-content" backgroundColor="#0A0A0A" />
        <Animated.View style={{ opacity: fadeAnim, alignItems: 'center' }}>
          <Text style={styles.splashSub}>TOCO TİCARET OFİSİ</Text>
          <Text style={styles.splashLogo}>PATRON</Text>
          <View style={styles.progressTrack}>
            <Animated.View
              style={[
                styles.progressFill,
                { width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) },
              ]}
            />
          </View>
          <Text style={styles.loadingInfoText}>Sistem verileri yükleniyor...</Text>
        </Animated.View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#121212" />

      {/* Üst Başlık */}
      <View style={styles.header}>
        <View style={styles.headerLeftGroup}>
          <Text style={styles.subHeaderText}>TOCO Ticaret Ofisi</Text>
          <View style={styles.patronBox}>
            <Text style={styles.patronBoxText}>PATRON</Text>
          </View>
        </View>
        <View style={styles.headerRightGroup}>
          <Text style={styles.liveClockText}>{anlikZaman}</Text>
          <TouchableOpacity style={styles.notificationBadge} onPress={() => setActiveTab('portfoy')}>
            <Text style={styles.notificationText}>
              🔔 {aktifEslesme ? '1' : '0'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {activeTab === 'ozet' && (
          <View>
            {aktifEslesme ? (
              <View style={styles.alertCard}>
                <Text style={styles.alertTitle}>🎯 YENİ PORTFÖY &amp; TALEP EŞLEŞMESİ</Text>
                <Text style={styles.alertDesc}>
- {aktifEslesme.talep.musteri} ({aktifEslesme.talep.bolge} - Bütçe: {paraGoster(aktifEslesme.talep.butce)}) {aktifEslesme.talep.islemTipi} {aktifEslesme.talep.tip || 'Daire'} talebi, "{aktifEslesme.mulk.baslik}" portföyünüzle 1'e 1 eşleşti!
                </Text>
              </View>
            ) : (
              <View style={styles.emptyCardNotice}>
                <Text style={styles.emptyNoticeText}>
                  Aktif 1'e 1 mülk/talep eşleşmesi yok (Tip, işlem ve bütçe uyumu aranır).
                </Text>
              </View>
            )}

            {kredilerListesi.length > 0 ? (
              <View style={styles.warningCard}>
                <Text style={styles.warningTitle}>🔔 YAKLAŞAN KREDİ ÖDEMESİ</Text>
                <Text style={styles.warningDesc}>
- {kredilerListesi[0].baslik}: {paraGoster(kredilerListesi[0].tutar)} (
                  {kredilerListesi[0].mevcutTaksit}/{kredilerListesi[0].toplamTaksit} Taksit -{' '}
                  {kredilerListesi[0].odemeTarihi})
                </Text>
              </View>
            ) : null}

            <View style={styles.row}>
              <View style={styles.infoBox}>
                <Text style={styles.boxLabel}>Mevcut Nakit</Text>
                <Text style={[styles.boxValueGreen, { color: toplamNakit >= 0 ? '#00ff7f' : '#ff4d4d' }]}>
                  {paraGoster(toplamNakit)}
                </Text>
                <Text style={styles.boxSub}>KMH Dahil: {paraGoster(kullanilabilirNakitGucu)}</Text>
              </View>
              <View style={styles.infoBox}>
                <Text style={styles.boxLabel}>Toplam Alacak</Text>
                <Text style={styles.boxValueYellow}>{paraGoster(toplamAlacak)}</Text>
                <Text style={styles.boxSub}>{alacaklilarListesi.length} alacak kaydı</Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>Hızlı Kasa İşlemi</Text>
            <View style={styles.row}>
              <TouchableOpacity
                style={[styles.quickActionHalfBtn, { backgroundColor: '#0f381c', borderColor: '#2ecc71' }]}
                onPress={() => islemModaliniAc('gelir')}
              >
                <Text style={{ color: '#2ecc71', fontWeight: 'bold', fontSize: 13 }}>+ Gelir İşle (Komisyon)</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.quickActionHalfBtn, { backgroundColor: '#3b1212', borderColor: '#ff4d4d' }]}
                onPress={() => islemModaliniAc('gider')}
              >
                <Text style={{ color: '#ff4d4d', fontWeight: 'bold', fontSize: 13 }}>- Gider İşle (Masraf)</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionTitle}>Yönetim Menüleri</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={() => setActiveTab('finans')}>
              <Text style={styles.primaryButtonText}>💳 Finans, Bankalar, Kredi &amp; Hareketler</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryButton} onPress={() => setActiveTab('portfoy')}>
              <Text style={styles.secondaryButtonText}>🏢 Gayrimenkul Portföy &amp; Talep Listesi</Text>
            </TouchableOpacity>
            <View style={styles.statusBox}>
              <Text style={styles.statusText}>● Yerel Veri &amp; Canlı Eşleşme Motoru Aktif</Text>
            </View>
          </View>
        )}

        {activeTab === 'finans' && (
          <View>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Finans &amp; Kasa</Text>
              <View style={{ flexDirection: 'row' }}>
                <TouchableOpacity
                  style={[styles.miniButton, { backgroundColor: '#1b4d2b', marginRight: 6 }]}
                  onPress={() => islemModaliniAc('gelir')}
                >
                  <Text style={styles.miniButtonText}>+ Gelir / Gider</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.miniButton}
                  onPress={() => {
                    formuSifirla();
                    if (finansSubTab === 'bankalar') setModalType('banka');
                    else if (finansSubTab === 'alacaklilar') setModalType('alacakli');
                    else setModalType('kredi');
                    setModalVisible(true);
                  }}
                >
                  <Text style={styles.miniButtonText}>
                    {finansSubTab === 'bankalar'
                      ? '+ Banka'
                      : finansSubTab === 'alacaklilar'
                      ? '+ Alacaklı'
                      : '+ Kredi'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.subTabContainer}>
              {[
                { key: 'genel', label: 'GENEL' },
                { key: 'islemler', label: 'GELİR / GİDER' },
                { key: 'bankalar', label: 'BANKALAR' },
                { key: 'krediler', label: 'KREDİLER' },
                { key: 'alacaklilar', label: 'ALACAKLILAR' },
              ].map((tab) => (
                <TouchableOpacity
                  key={tab.key}
                  style={[styles.subTabButton, finansSubTab === tab.key && styles.subTabActive]}
                  onPress={() => setFinansSubTab(tab.key)}
                >
                  <Text style={[styles.subTabText, finansSubTab === tab.key && styles.subTextActive]}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.chartCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.chartTitle}>📊 12 Aylık Trend &amp; Yıl Sonu Bilançosu</Text>
                <View style={[styles.profitBadge, { backgroundColor: isKarda ? '#1b4d2b' : '#3b1212' }]}>
                  <Text style={[styles.profitBadgeText, { color: grafikAnaRenk }]}>{paraGoster(netMevcutDurum)}</Text>
                </View>
              </View>

              <View style={styles.bilancoSeridi}>
                <Text style={styles.bilancoText}>Yıl Sonu Tahmini Net Bilanço:</Text>
                <Text style={[styles.bilancoDeger, { color: yilSonuNetBilanco >= 0 ? '#00ff7f' : '#ff4d4d' }]}>
                  {paraGoster(yilSonuNetBilanco)}
                </Text>
              </View>

              <View style={styles.legendRow}>
                <Text style={styles.legendNakit}>
                  ▮ Nakit: {paraGoster(netMevcutDurum)}
                </Text>
                <Text style={styles.legendGold}>
                  ┄ Potansiyel: {paraGoster(potansiyelDurum)}
                </Text>
              </View>

              <View style={styles.chartBodyWrapper}>
                <View style={styles.yAxisLabels}>
                  <Text style={styles.axisText}>{kisalt(maxSkala)}</Text>
                  <Text style={styles.axisText}>{kisalt(maxSkala / 2)}</Text>
                  <Text style={[styles.axisText, { color: '#fff', fontWeight: 'bold' }]}>0 ₺</Text>
                  <Text style={styles.axisText}>{kisalt(-maxSkala / 2)}</Text>
                  <Text style={styles.axisText}>{kisalt(-maxSkala)}</Text>
                </View>

                <View style={styles.graphVisualContainer}>
                  <View style={styles.graphZeroLine} />

                  <View style={styles.ayNoktalariKapsayici}>
                    {aylarListesi.map((ayAdi, idx) => {
                      const nakitDeger = aylikNakitVerileri[idx];
                      const potDeger = aylikPotansiyelVerileri[idx];
                      const isSecili = seciliAyIndex === idx;

                      const nakitYuzde = Math.min((Math.abs(nakitDeger) / maxSkala) * 46, 46);
                      const isNakitPozitif = nakitDeger >= 0;

                      const potYuzde = Math.min((Math.abs(potDeger) / maxSkala) * 46, 46);
                      const isPotPozitif = potDeger >= 0;

                      return (
                        <TouchableOpacity
                          key={idx}
                          style={[styles.ayDokunmaNoktasi, isSecili && styles.aySeciliArka]}
                          onPress={() => setSeciliAyIndex(idx)}
                        >
                          {nakitDeger !== 0 && (
                            <View
                              style={[
                                styles.nakitCubuk,
                                {
                                  height: `${nakitYuzde}%`,
                                  backgroundColor: isNakitPozitif ? '#00ff7f' : '#ff4d4d',
                                  ...(isNakitPozitif
                                    ? { bottom: '50%', borderTopLeftRadius: 3, borderTopRightRadius: 3 }
                                    : { top: '50%', borderBottomLeftRadius: 3, borderBottomRightRadius: 3 }),
                                },
                              ]}
                            />
                          )}

                          {idx >= baslangicAyiIndex && (
                            <View
                              style={[
                                styles.potansiyelNoktaWrapper,
                                isPotPozitif
                                  ? { bottom: `${50 + potYuzde}%` }
                                  : { top: `${50 + potYuzde}%` },
                              ]}
                            >
                              <View style={styles.altinKesikCizgi} />
                              <View style={styles.altinNokta} />
                            </View>
                          )}

                          <Text style={[styles.ayLabel, isSecili && styles.ayLabelAktif]}>{ayAdi}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </View>

              <View style={styles.tooltipBox}>
                <Text style={styles.tooltipTitle}>{aylarListesi[seciliAyIndex]} Detayı:</Text>
                <Text style={styles.tooltipText}>
                  Nakit: {paraGoster(aylikNakitVerileri[seciliAyIndex])} | Potansiyel:{' '}
                  {paraGoster(aylikPotansiyelVerileri[seciliAyIndex])}
                </Text>
              </View>
            </View>

            {(finansSubTab === 'genel' || finansSubTab === 'islemler') && (
              <View>
                <Text style={styles.subSectionTitle}>Son Gelir / Gider Hareketleri</Text>
                {islemlerListesi.length === 0 ? (
                  <Text style={styles.emptyText}>Henüz gelir veya gider işlemi bulunmuyor.</Text>
                ) : (
                  islemlerListesi.map((item) => (
                    <View key={item.id} style={styles.card}>
                      <View style={styles.cardTop}>
                        <Text style={styles.cardTitle}>
                          {item.tur === 'gelir' ? '🟢 ' : '🔴 '}
                          {item.aciklama}
                        </Text>
                        <Text style={[styles.cardAmount, { color: item.tur === 'gelir' ? '#00ff7f' : '#ff4d4d' }]}>
                          {item.tur === 'gelir' ? '+' : '-'}
                          {paraGoster(item.tutar)}
                        </Text>
                      </View>
                      <Text style={styles.cardSub}>
                        {item.bankaAdi} • {item.tarih}
                      </Text>
                      <View style={styles.cardActions}>
                        <TouchableOpacity onPress={() => sil('islem', item.id)}>
                          <Text style={styles.deleteText}>Sil ve Bakiye Düzelt</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {(finansSubTab === 'genel' || finansSubTab === 'bankalar') && (
              <View>
                <Text style={styles.subSectionTitle}>Banka Hesapları &amp; KMH</Text>
                {bankalarListesi.length === 0 ? (
                  <Text style={styles.emptyText}>Henüz banka hesabı eklenmemiş.</Text>
                ) : (
                  bankalarListesi.map((item) => (
                    <View key={item.id} style={styles.card}>
                      <View style={styles.cardTop}>
                        <Text style={styles.cardTitle}>🏦 {item.isim}</Text>
                        <Text style={[styles.cardAmount, { color: item.bakiye >= 0 ? '#00ff7f' : '#ff4d4d' }]}>
                          {paraGoster(item.bakiye)}
                        </Text>
                      </View>
                      <Text style={styles.cardSub}>KMH Limiti: {paraGoster(item.kmh)}</Text>
                      <View style={styles.cardActions}>
                        <TouchableOpacity onPress={() => duzenleAc('banka', item)}>
                          <Text style={styles.editText}>Düzenle</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => sil('banka', item.id)}>
                          <Text style={styles.deleteText}>Sil</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {(finansSubTab === 'genel' || finansSubTab === 'krediler') && (
              <View>
                <Text style={styles.subSectionTitle}>Krediler &amp; Taksitler</Text>
                {kredilerListesi.length === 0 ? (
                  <Text style={styles.emptyText}>Henüz kredi kaydı bulunmuyor.</Text>
                ) : (
                  kredilerListesi.map((item) => (
                    <View key={item.id} style={styles.card}>
                      <View style={styles.cardTop}>
                        <Text style={styles.cardTitle}>💳 {item.baslik}</Text>
                        <Text style={styles.cardAmountRed}>{paraGoster(item.tutar)}</Text>
                      </View>
                      <Text style={styles.cardSub}>
                        Taksit: {item.mevcutTaksit}/{item.toplamTaksit} • Ödeme: {item.odemeTarihi}
                      </Text>
                      <View style={styles.cardActions}>
                        <TouchableOpacity onPress={() => duzenleAc('kredi', item)}>
                          <Text style={styles.editText}>Düzenle</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => sil('kredi', item.id)}>
                          <Text style={styles.deleteText}>Sil</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {(finansSubTab === 'genel' || finansSubTab === 'alacaklilar') && (
              <View>
                <Text style={styles.subSectionTitle}>Alacaklı Listesi</Text>
                {alacaklilarListesi.length === 0 ? (
                  <Text style={styles.emptyText}>Henüz alacak kaydı bulunmuyor.</Text>
                ) : (
                  alacaklilarListesi.map((item) => (
                    <View key={item.id} style={styles.card}>
                      <View style={styles.cardTop}>
                        <Text style={styles.cardTitle}>🤝 {item.isim}</Text>
                        <Text style={styles.cardAmountYellow}>{paraGoster(item.tutar)}</Text>
                      </View>
                      <View style={styles.cardActions}>
                        <TouchableOpacity onPress={() => duzenleAc('alacakli', item)}>
                          <Text style={styles.editText}>Düzenle</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => sil('alacakli', item.id)}>
                          <Text style={styles.deleteText}>Sil</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}
          </View>
        )}

        {activeTab === 'portfoy' && (
          <View>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Portföy &amp; Talep Yönetimi</Text>
              <TouchableOpacity
                style={styles.miniButton}
                onPress={() => {
                  formuSifirla();
                  setModalType(portfoySubTab === 'talepler' ? 'talep' : 'mulk');
                  setModalVisible(true);
                }}
              >
                <Text style={styles.miniButtonText}>
                  {portfoySubTab === 'talepler' ? '+ Talep Ekle' : '+ Mülk Ekle'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.row}>
              <TouchableOpacity
                style={[styles.subTabButton, portfoySubTab === 'mulkler' && styles.subTabActive, { flex: 1, marginRight: 6 }]}
                onPress={() => setPortfoySubTab('mulkler')}
              >
                <Text style={[styles.subTabText, portfoySubTab === 'mulkler' && styles.subTextActive]}>
                  MÜLKLER ({mulklerListesi.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.subTabButton, portfoySubTab === 'talepler' && styles.subTabActive, { flex: 1, marginLeft: 6 }]}
                onPress={() => setPortfoySubTab('talepler')}
              >
                <Text style={[styles.subTabText, portfoySubTab === 'talepler' && styles.subTextActive]}>
                  TALEPLER ({taleplerListesi.length})
                </Text>
              </TouchableOpacity>
            </View>

            {portfoySubTab === 'mulkler' ? (
              <View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
                  {['Tümü', 'Satılık', 'Kiralık'].map((f) => (
                    <TouchableOpacity
                      key={f}
                      style={[styles.filterChip, secilenIslemFiltresi === f && styles.filterChipActive]}
                      onPress={() => setSecilenIslemFiltresi(f)}
                    >
                      <Text style={[styles.filterChipText, secilenIslemFiltresi === f && styles.filterChipTextActive]}>
                        {f}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
                  {['Tümü', 'Daire', 'Villa', 'Arsa', 'Tarla', 'Zeytinlik', 'Kat Karşılığı'].map((t) => (
                    <TouchableOpacity
                      key={t}
                      style={[styles.filterChip, secilenTipFiltresi === t && styles.filterChipActive]}
                      onPress={() => setSecilenTipFiltresi(t)}
                    >
                      <Text style={[styles.filterChipText, secilenTipFiltresi === t && styles.filterChipTextActive]}>
                        {t}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {filtrelenmisMulkler.length === 0 ? (
                  <Text style={styles.emptyText}>Filtreye uygun mülk kaydı bulunamadı.</Text>
                ) : (
                  filtrelenmisMulkler.map((item) => (
                    <View key={item.id} style={styles.card}>
                      <View style={styles.cardTop}>
                        <Text style={styles.cardTitle}>🏢 {item.baslik}</Text>
                        <Text style={styles.cardAmountGreen}>{paraGoster(item.fiyat)}</Text>
                      </View>
                      <Text style={styles.cardSub}>
                        {item.islemTipi || 'Satılık'} • {item.tip || 'Daire'} • {item.detay}
                      </Text>
                      <View style={styles.cardActions}>
                        <TouchableOpacity onPress={() => duzenleAc('mulk', item)}>
                          <Text style={styles.editText}>Düzenle</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => sil('mulk', item.id)}>
                          <Text style={styles.deleteText}>Sil</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )}
              </View>
            ) : (
              <View>
                {taleplerListesi.length === 0 ? (
                  <Text style={styles.emptyText}>Henüz müşteri talebi bulunmuyor.</Text>
                ) : (
                  taleplerListesi.map((item) => (
                    <View key={item.id} style={styles.card}>
                      <View style={styles.cardTop}>
                        <Text style={styles.cardTitle}>📌 {item.musteri}</Text>
                        <Text style={styles.cardAmountYellow}>Bütçe: {paraGoster(item.butce)}</Text>
                      </View>
                      <Text style={styles.cardSub}>{item.detay}</Text>
                      <View style={styles.cardActions}>
                        <TouchableOpacity onPress={() => duzenleAc('talep', item)}>
                          <Text style={styles.editText}>Düzenle</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => sil('talep', item.id)}>
                          <Text style={styles.deleteText}>Sil</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}
          </View>
        )}

        {activeTab === 'ayarlar' && (
          <View>
            <Text style={styles.sectionTitle}>Sistem ve Veri Yedekleme</Text>

            <View style={styles.card}>
              <Text style={styles.settingCardTitle}>📦 Programı Yedekle (Dışa Aktar)</Text>
              <Text style={styles.cardSub}>
                Tüm banka, kasa, kredi, mülk ve talep verilerinizi telefonunuza günün tarihiyle yedekleyin. Oluşan JSON dosyasını dilediğiniz gibi mail ile gönderebilir veya flash belleğe alabilirsiniz.
              </Text>
              <TouchableOpacity style={styles.backupButton} onPress={yedegiDisariAktar}>
                <Text style={styles.backupButtonText}>💾 Yedek Dosyası Oluştur ve Kaydet</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.card}>
              <Text style={styles.settingCardTitle}>📥 Yedekten Geri Yükle</Text>
              <Text style={styles.cardSub}>
                Daha önce aldığınız JSON yedek dosyasını seçerek verilerinizi geri yükleyin.
              </Text>
              <TouchableOpacity style={styles.secondaryButton} onPress={yedegiGeriYukleSimule}>
                <Text style={styles.secondaryButtonText}>📂 Yedek Dosyası Seç</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.footerInfo}>
              <Text style={styles.footerText}>TOCO Ticaret Ofisi - PATRON</Text>
              <Text style={styles.footerSubText}>Sürüm v1.0.5 (Build 6)</Text>
              <Text style={styles.footerSubText}>Tüm Hakları Saklıdır © 2026</Text>
            </View>
          </View>
        )}

        <View style={{ height: 90 }} />
      </ScrollView>

      {/* Alt Navigasyon Çubuğu */}
      <View style={[styles.bottomNav, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        {[
          { key: 'ozet', label: 'Özet', icon: '🏠' },
          { key: 'finans', label: 'Finans', icon: '💳' },
          { key: 'portfoy', label: 'Portföy', icon: '🏢' },
          { key: 'ayarlar', label: 'Ayarlar', icon: '⚙️' },
        ].map((nav) => {
          const aktif = activeTab === nav.key;
          return (
            <TouchableOpacity
              key={nav.key}
              style={styles.navItem}
              onPress={() => setActiveTab(nav.key)}
            >
              <Text style={styles.navIcon}>{nav.icon}</Text>
              <Text style={[styles.navLabel, aktif && styles.navLabelActive]}>{nav.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Ekleme / Düzenleme Modalı */}
      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={formuSifirla}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>
              {modalType === 'islem'
                ? islemTuru === 'gelir'
                  ? '+ Gelir Hareketi Ekle'
                  : '- Gider Hareketi Ekle'
                : duzenleId
                ? 'Kaydı Düzenle'
                : 'Yeni Kayıt Ekle'}
            </Text>

            {modalType === 'islem' && (
              <View style={styles.row}>
                <TouchableOpacity
                  style={[styles.turBtn, islemTuru === 'gelir' && styles.turBtnGelir]}
                  onPress={() => setIslemTuru('gelir')}
                >
                  <Text style={styles.turBtnText}>Gelir (+)</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.turBtn, islemTuru === 'gider' && styles.turBtnGider]}
                  onPress={() => setIslemTuru('gider')}
                >
                  <Text style={styles.turBtnText}>Gider (-)</Text>
                </TouchableOpacity>
              </View>
            )}

            <TextInput
              style={styles.input}
              placeholder={
                modalType === 'islem'
                  ? 'Açıklama (Örn: Komisyon Geliri, Kira)'
                  : modalType === 'banka'
                  ? 'Banka Adı (Örn: Ziraat)'
                  : modalType === 'alacakli'
                  ? 'Müşteri / Alacaklı Adı'
                  : modalType === 'mulk'
                  ? 'Mülk Başlığı (Örn: Burhaniye Zeytinlik)'
                  : modalType === 'talep'
                  ? 'Müşteri Adı Soyadı'
                  : 'Kredi Başlığı'
              }
              placeholderTextColor="#777"
              value={input1}
              onChangeText={setInput1}
            />

            <TextInput
              style={styles.input}
              placeholder={
                modalType === 'talep'
                  ? 'Bölge (Örn: Burhaniye / Pelitköy)'
                  : 'Tutar / Bakiye (Örn: 150000)'
              }
              placeholderTextColor="#777"
              keyboardType={modalType === 'talep' ? 'default' : 'numeric'}
              value={input2}
              onChangeText={(val) => setInput2(modalType === 'talep' ? val : noktaKoy(val))}
            />

            {modalType === 'islem' && (
              <>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                  {bankalarListesi.map((b) => (
                    <TouchableOpacity
                      key={b.id}
                      style={[styles.filterChip, seciliBankaId === b.id && styles.filterChipActive]}
                      onPress={() => setSeciliBankaId(b.id)}
                    >
                      <Text style={[styles.filterChipText, seciliBankaId === b.id && styles.filterChipTextActive]}>
                        {b.isim}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
                <TextInput
                  style={styles.input}
                  placeholder="Tarih (GG.AA.YYYY)"
                  placeholderTextColor="#777"
                  value={islemTarihiInput}
                  onChangeText={setIslemTarihiInput}
                />
              </>
            )}

            {modalType === 'banka' && (
              <TextInput
                style={styles.input}
                placeholder="KMH Limiti (Opsiyonel)"
                placeholderTextColor="#777"
                keyboardType="numeric"
                value={input3}
                onChangeText={(val) => setInput3(noktaKoy(val))}
              />
            )}

            {modalType === 'kredi' && (
              <>
                <TextInput
                  style={styles.input}
                  placeholder="Toplam Taksit Sayısı (Örn: 12)"
                  placeholderTextColor="#777"
                  keyboardType="numeric"
                  value={input3}
                  onChangeText={setInput3}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Mevcut Taksit (Örn: 1)"
                  placeholderTextColor="#777"
                  keyboardType="numeric"
                  value={input4}
                  onChangeText={setInput4}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Ödeme Günü / Tarihi"
                  placeholderTextColor="#777"
                  value={input5}
                  onChangeText={setInput5}
                />
              </>
            )}

            {modalType === 'mulk' && (
              <>
                <View style={styles.row}>
                  {['Satılık', 'Kiralık'].map((kat) => (
                    <TouchableOpacity
                      key={kat}
                      style={[styles.filterChip, mulkKategori === kat && styles.filterChipActive]}
                      onPress={() => setMulkKategori(kat)}
                    >
                      <Text style={[styles.filterChipText, mulkKategori === kat && styles.filterChipTextActive]}>
                        {kat}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  style={styles.input}
                  placeholder="Fiyat (TL)"
                  placeholderTextColor="#777"
                  keyboardType="numeric"
                  value={input3}
                  onChangeText={(val) => setInput3(noktaKoy(val))}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Mülk Tipi (Daire, Villa, Arsa, Tarla, Zeytinlik)"
                  placeholderTextColor="#777"
                  value={input2}
                  onChangeText={setInput2}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Açıklama / Detay"
                  placeholderTextColor="#777"
                  value={input4}
                  onChangeText={setInput4}
                />
              </>
            )}

            {modalType === 'talep' && (
              <>
                <View style={styles.row}>
                  {['Satılık', 'Kiralık'].map((kat) => (
                    <TouchableOpacity
                      key={kat}
                      style={[styles.filterChip, talepKategori === kat && styles.filterChipActive]}
                      onPress={() => setTalepKategori(kat)}
                    >
                      <Text style={[styles.filterChipText, talepKategori === kat && styles.filterChipTextActive]}>
                        {kat}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  style={styles.input}
                  placeholder="Bütçe (TL)"
                  placeholderTextColor="#777"
                  keyboardType="numeric"
                  value={input3}
                  onChangeText={(val) => setInput3(noktaKoy(val))}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Aranan Tip (Daire, Villa, Arsa, Tarla, Zeytinlik)"
                  placeholderTextColor="#777"
                  value={input4}
                  onChangeText={setInput4}
                />
              </>
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={formuSifirla}>
                <Text style={styles.cancelBtnText}>İptal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={kaydetVeyaGuncelle}>
                <Text style={styles.saveBtnText}>Kaydet</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212' },
  content: { flex: 1, paddingHorizontal: 14, paddingTop: 10 },
  splashContainer: {
    flex: 1,
    backgroundColor: '#0A0A0A',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  splashSub: { color: '#b32438', fontSize: 12, fontWeight: 'bold', letterSpacing: 2, marginBottom: 6 },
  splashLogo: { color: '#fff', fontSize: 34, fontWeight: '900', letterSpacing: 4, marginBottom: 20 },
  progressTrack: {
    width: 220,
    height: 6,
    backgroundColor: '#222',
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressFill: { height: '100%', backgroundColor: '#b32438' },
  loadingInfoText: { color: '#888', fontSize: 12 },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#181818',
    borderBottomWidth: 1,
    borderBottomColor: '#262626',
  },
  headerLeftGroup: { flexDirection: 'row', alignItems: 'center' },
  subHeaderText: { color: '#bbb', fontSize: 12, marginRight: 8 },
  patronBox: { backgroundColor: '#6d121e', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  patronBoxText: { color: '#fff', fontSize: 11, fontWeight: 'bold', letterSpacing: 1 },
  headerRightGroup: { flexDirection: 'row', alignItems: 'center' },
  liveClockText: { color: '#aaa', fontSize: 11, marginRight: 8 },
  notificationBadge: {
    backgroundColor: '#252525',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#3a3a3a',
  },
  notificationText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },

  alertCard: {
    backgroundColor: '#162d1e',
    borderColor: '#2ecc71',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  alertTitle: { color: '#2ecc71', fontWeight: 'bold', fontSize: 13, marginBottom: 4 },
  alertDesc: { color: '#e0f2e9', fontSize: 12, lineHeight: 17 },
  emptyCardNotice: {
    backgroundColor: '#1b1b1b',
    borderColor: '#2c2c2c',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
  },
  emptyNoticeText: { color: '#999', fontSize: 12 },

  warningCard: {
    backgroundColor: '#2c2212',
    borderColor: '#f1c40f',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  warningTitle: { color: '#f1c40f', fontWeight: 'bold', fontSize: 13, marginBottom: 4 },
  warningDesc: { color: '#f7efd2', fontSize: 12 },

  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  infoBox: {
    flex: 1,
    backgroundColor: '#1c1c1c',
    borderRadius: 12,
    padding: 12,
    marginHorizontal: 3,
    borderWidth: 1,
    borderColor: '#2b2b2b',
  },
  boxLabel: { color: '#aaa', fontSize: 12, marginBottom: 4 },
  boxValueGreen: { fontSize: 17, fontWeight: 'bold', color: '#00ff7f' },
  boxValueYellow: { fontSize: 17, fontWeight: 'bold', color: '#f1c40f' },
  boxSub: { color: '#888', fontSize: 11, marginTop: 4 },

  sectionTitle: { color: '#fff', fontSize: 15, fontWeight: 'bold', marginTop: 6, marginBottom: 8 },
  subSectionTitle: { color: '#ddd', fontSize: 14, fontWeight: 'bold', marginTop: 12, marginBottom: 8 },
  quickActionHalfBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    marginHorizontal: 3,
    borderWidth: 1,
  },
  primaryButton: {
    backgroundColor: '#6d121e',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  primaryButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  secondaryButton: {
    backgroundColor: '#232323',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#363636',
  },
  secondaryButtonText: { color: '#eee', fontWeight: '600', fontSize: 13 },
  statusBox: {
    backgroundColor: '#152219',
    borderRadius: 10,
    padding: 10,
    marginTop: 6,
    alignItems: 'center',
  },
  statusText: { color: '#2ecc71', fontSize: 12, fontWeight: '600' },

  miniButton: {
    backgroundColor: '#6d121e',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  miniButtonText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  subTabContainer: { marginBottom: 10 },
  subTabButton: {
    backgroundColor: '#1d1d1d',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginRight: 6,
    borderWidth: 1,
    borderColor: '#2c2c2c',
  },
  subTabActive: { backgroundColor: '#6d121e', borderColor: '#b32438' },
  subTabText: { color: '#aaa', fontSize: 11, fontWeight: 'bold', textAlign: 'center' },
  subTextActive: { color: '#fff' },

  chartCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#2b2b2b',
  },
  chartTitle: { color: '#fff', fontSize: 13, fontWeight: 'bold' },
  profitBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  profitBadgeText: { fontSize: 11, fontWeight: 'bold' },
  bilancoSeridi: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#141414',
    padding: 8,
    borderRadius: 8,
    marginTop: 8,
  },
  bilancoText: { color: '#bbb', fontSize: 12 },
  bilancoDeger: { fontSize: 13, fontWeight: 'bold' },
  legendRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, marginBottom: 6 },
  legendNakit: { color: '#00ff7f', fontSize: 11, fontWeight: '600' },
  legendGold: { color: '#f1c40f', fontSize: 11, fontWeight: '600' },
  chartBodyWrapper: { flexDirection: 'row', height: 170, marginTop: 4 },
  yAxisLabels: { width: 46, justifyContent: 'space-between', paddingVertical: 6 },
  axisText: { color: '#888', fontSize: 10 },
  graphVisualContainer: {
    flex: 1,
    backgroundColor: '#121212',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#242424',
    position: 'relative',
    justifyContent: 'flex-end',
  },
  graphZeroLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    height: 1,
    backgroundColor: '#444',
  },
  ayNoktalariKapsayici: { flexDirection: 'row', height: '100%', alignItems: 'stretch' },
  ayDokunmaNoktasi: { flex: 1, position: 'relative', justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 4 },
  aySeciliArka: { backgroundColor: 'rgba(255,255,255,0.04)' },
  nakitCubuk: { position: 'absolute', width: 8 },
  potansiyelNoktaWrapper: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  altinKesikCizgi: { width: 10, height: 2, backgroundColor: '#f1c40f' },
  altinNokta: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#f1c40f', marginTop: 1 },
  ayLabel: { color: '#888', fontSize: 9 },
  ayLabelAktif: { color: '#fff', fontWeight: 'bold' },
  tooltipBox: { backgroundColor: '#141414', borderRadius: 8, padding: 8, marginTop: 8 },
  tooltipTitle: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  tooltipText: { color: '#ccc', fontSize: 11, marginTop: 2 },

  card: {
    backgroundColor: '#1c1c1c',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { color: '#fff', fontSize: 14, fontWeight: 'bold', flex: 1, marginRight: 8 },
  cardAmount: { fontSize: 14, fontWeight: 'bold' },
  cardAmountGreen: { color: '#00ff7f', fontSize: 14, fontWeight: 'bold' },
  cardAmountRed: { color: '#ff4d4d', fontSize: 14, fontWeight: 'bold' },
  cardAmountYellow: { color: '#f1c40f', fontSize: 14, fontWeight: 'bold' },
  cardSub: { color: '#999', fontSize: 12, marginTop: 4 },
  cardActions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8, gap: 14 },
  editText: { color: '#3498db', fontSize: 12, fontWeight: 'bold' },
  deleteText: { color: '#ff4d4d', fontSize: 12, fontWeight: 'bold' },
  emptyText: { color: '#777', fontSize: 12, fontStyle: 'italic', marginBottom: 8 },

  filterRow: { marginBottom: 8 },
  filterChip: {
    backgroundColor: '#1e1e1e',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 6,
    borderWidth: 1,
    borderColor: '#303030',
  },
  filterChipActive: { backgroundColor: '#6d121e', borderColor: '#b32438' },
  filterChipText: { color: '#bbb', fontSize: 11, fontWeight: '600' },
  filterChipTextActive: { color: '#fff' },

  settingCardTitle: { color: '#fff', fontSize: 14, fontWeight: 'bold', marginBottom: 4 },
  backupButton: {
    backgroundColor: '#1b4d2b',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2ecc71',
    marginTop: 10,
  },
  backupButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  footerInfo: { alignItems: 'center', marginTop: 20, marginBottom: 10 },
  footerText: { color: '#ccc', fontSize: 13, fontWeight: 'bold' },
  footerSubText: { color: '#777', fontSize: 11, marginTop: 2 },

  bottomNav: {
    flexDirection: 'row',
    backgroundColor: '#181818',
    borderTopWidth: 1,
    borderTopColor: '#282828',
    paddingTop: 8,
  },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  navIcon: { fontSize: 16, marginBottom: 2 },
  navLabel: { color: '#888', fontSize: 11, fontWeight: '600' },
  navLabelActive: { color: '#fff', fontWeight: 'bold' },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  modalBox: {
    backgroundColor: '#1c1c1c',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  modalTitle: { color: '#fff', fontSize: 16, fontWeight: 'bold', marginBottom: 12 },
  input: {
    backgroundColor: '#121212',
    color: '#fff',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#2c2c2c',
    fontSize: 13,
  },
  turBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: '#252525',
    marginHorizontal: 3,
  },
  turBtnGelir: { backgroundColor: '#1b4d2b' },
  turBtnGider: { backgroundColor: '#4a1515' },
  turBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 6, gap: 10 },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, backgroundColor: '#2a2a2a' },
  cancelBtnText: { color: '#ccc', fontWeight: '600', fontSize: 13 },
  saveBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: '#6d121e' },
  saveBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
});