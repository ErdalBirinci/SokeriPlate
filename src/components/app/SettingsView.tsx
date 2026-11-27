import { useEffect, useRef, useState } from 'react';
import { downloadBackup, downloadEncryptedBackup, parseBackup } from '../../lib/backup';
import { parseCgmFile, suggestCgmLabels } from '../../lib/cgm';
import {
  formatBytes,
  formatGlucose,
  fromMgdl,
  glucoseUnitLabel,
  num,
  toMgdl,
} from '../../lib/format';
import { decryptBackupText, isEncryptedBackupText } from '../../lib/crypto';
import { ClinicalReport } from './ClinicalReport';
import { isStandalone, onInstallAvailable, promptInstall } from '../../lib/pwa';
import { requestPersistence } from '../../lib/db';
import type { BackupPayload, GlucoseUnit, ImportMode } from '../../lib/types';
import { useApp } from '../../state/app';
import { Icon, Logo, Modal, Segmented, toast, useConfirm } from '../ui';

export function SettingsView() {
  const {
    settings,
    meals,
    entries,
    storage,
    updateSettings,
    updateEntry,
    loadDemo,
    clearData,
    importBackup,
    reloadStorage,
  } = useApp();
  const { confirm, dialog } = useConfirm();
  const fileInput = useRef<HTMLInputElement>(null);
  const cgmInput = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(settings.name);
  const [unit, setUnit] = useState<GlucoseUnit>(settings.unit);
  const [low, setLow] = useState(
    settings.unit === 'mmol' ? fromMgdl(settings.targetLow, 'mmol').toFixed(1) : String(settings.targetLow),
  );
  const [high, setHigh] = useState(
    settings.unit === 'mmol' ? fromMgdl(settings.targetHigh, 'mmol').toFixed(1) : String(settings.targetHigh),
  );
  const [installable, setInstallable] = useState(false);
  const [backupPassword, setBackupPassword] = useState('');
  const [exportingBackup, setExportingBackup] = useState(false);
  const [pendingImport, setPendingImport] = useState<BackupPayload | null>(null);
  const [encryptedFile, setEncryptedFile] = useState<string | null>(null);
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [applyingImport, setApplyingImport] = useState<ImportMode | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    setName(settings.name);
    setUnit(settings.unit);
    setLow(
      settings.unit === 'mmol'
        ? fromMgdl(settings.targetLow, 'mmol').toFixed(1)
        : String(settings.targetLow),
    );
    setHigh(
      settings.unit === 'mmol'
        ? fromMgdl(settings.targetHigh, 'mmol').toFixed(1)
        : String(settings.targetHigh),
    );
  }, [settings]);

  useEffect(() => onInstallAvailable(setInstallable), []);

  const changeUnit = (next: GlucoseUnit) => {
    if (next === unit) return;
    const lowMg = toMgdl(num(low, settings.targetLow), unit);
    const highMg = toMgdl(num(high, settings.targetHigh), unit);
    setUnit(next);
    setLow(next === 'mmol' ? fromMgdl(lowMg, 'mmol').toFixed(1) : String(Math.round(lowMg)));
    setHigh(next === 'mmol' ? fromMgdl(highMg, 'mmol').toFixed(1) : String(Math.round(highMg)));
  };

  const saveProfile = async () => {
    const lowMg = Math.round(toMgdl(num(low, settings.targetLow), unit));
    const highMg = Math.round(toMgdl(num(high, settings.targetHigh), unit));
    if (lowMg <= 40 || highMg > 400 || lowMg >= highMg - 5) {
      toast('Hedef aralığını kontrol et.', 'error');
      return;
    }
    await updateSettings({
      name: name.trim().slice(0, 60),
      unit,
      targetLow: lowMg,
      targetHigh: highMg,
    });
    toast('Tercihler kaydedildi.');
  };

  const exportBackup = () => {
    downloadBackup(meals, entries, settings);
    toast('JSON yedeği indirildi.');
  };

  const exportEncrypted = async () => {
    if (backupPassword.length < 8) {
      toast('Şifre en az 8 karakter olmalı.', 'error');
      return;
    }
    setExportingBackup(true);
    try {
      await downloadEncryptedBackup(meals, entries, settings, backupPassword);
      setBackupPassword('');
      toast('Şifreli yedek indirildi. Şifreyi kaybetme; geri alınamaz.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Yedek oluşturulamadı.', 'error');
    } finally {
      setExportingBackup(false);
    }
  };

  const importFile = async (file: File) => {
    try {
      const text = await file.text();
      if (isEncryptedBackupText(text)) {
        setUnlockPassword('');
        setEncryptedFile(text);
        return;
      }
      setPendingImport(parseBackup(text));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Yedek okunamadı.', 'error');
    }
  };

  const closeEncrypted = () => {
    setEncryptedFile(null);
    setUnlockPassword('');
  };

  const unlockBackup = async () => {
    if (!encryptedFile) return;
    setUnlocking(true);
    try {
      const plain = await decryptBackupText(encryptedFile, unlockPassword);
      setPendingImport(parseBackup(plain));
      closeEncrypted();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Yedek açılamadı.', 'error');
    } finally {
      setUnlocking(false);
    }
  };

  const applyImport = async (mode: ImportMode) => {
    if (!pendingImport || applyingImport) return;
    setApplyingImport(mode);
    try {
      await importBackup(pendingImport, mode);
      setPendingImport(null);
      toast(mode === 'merge' ? 'Yedek mevcut hafızayla birleştirildi.' : 'Yedek geri yüklendi.');
    } catch (err) {
      // Keep the preview open so the user can retry without picking the file again.
      toast(err instanceof Error ? err.message : 'Yedek uygulanamadı.', 'error');
    } finally {
      setApplyingImport(null);
    }
  };

  const importCgm = async (file: File) => {
    try {
      const readings = parseCgmFile(await file.text());
      if (!readings.length) throw new Error('Dosyada CGM okuması bulunamadı.');
      const suggestions = suggestCgmLabels(entries, readings, settings);
      if (!suggestions.length) {
        toast('Boş etiketle eşleşen okuma yok (±45 dk).');
        return;
      }
      const ok = await confirm({
        title: 'CGM etiketleri doldurulsun mu?',
        text: `${readings.length} okuma bulundu. ${suggestions.length} boş etiket, en yakın okumayla (±45 dk) doldurulacak. Dolu etiketlere dokunulmaz. Düşük okumalar sarı işaretlenir.`,
        confirmLabel: 'Etiketleri uygula',
        danger: false,
      });
      if (!ok) return;
      for (const suggestion of suggestions) {
        await updateEntry(
          suggestion.entry.id,
          suggestion.slot === '2h'
            ? { cgm2h: suggestion.label, cgm2hValue: suggestion.mgdl }
            : { cgm4h: suggestion.label, cgm4hValue: suggestion.mgdl },
        );
      }
      toast(`${suggestions.length} etiket CGM verisinden dolduruldu.`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'CGM dosyası okunamadı.', 'error');
    }
  };

  const handleDemo = async () => {
    const ok = await confirm({
      title: 'Örnek veriler eklensin mi?',
      text: '9 örnek yemek ve geçmiş kayıtlar mevcut kayıtlarının yanına eklenir. Dilediğin zaman silebilirsin.',
      confirmLabel: 'Örnekleri ekle',
      danger: false,
    });
    if (!ok) return;
    await loadDemo();
    toast('Örnek hafıza eklendi.');
  };

  const handleClear = async () => {
    const ok = await confirm({
      title: 'Tüm kayıtlar silinsin mi?',
      text: `${meals.length} yemek ve ${entries.length} öğün kaydı bu cihazdan silinecek. Önce JSON yedeği almanı öneririz.`,
      confirmLabel: 'Her şeyi sil',
    });
    if (!ok) return;
    await clearData();
    toast('Tüm kayıtlar silindi.');
  };

  const handlePersist = async () => {
    const ok = await requestPersistence();
    await reloadStorage();
    toast(ok ? 'Kalıcı depolama açıldı.' : 'Tarayıcı kalıcı depolamaya izin vermedi.');
  };

  const handleInstall = async () => {
    const accepted = await promptInstall();
    toast(accepted ? 'Kurulum başlatıldı.' : 'Kurulum iptal edildi.');
  };

  const quotaPercent = storage.quota ? Math.min(100, (storage.usage / storage.quota) * 100) : 0;

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Yerel kasa</span>
          <h1 className="page-title">Ayarlar</h1>
          <p className="page-sub">Hedefler, yedekleme ve cihaz verileri. Hepsi bu tarayıcıda.</p>
        </div>
      </div>

      <div className="settings-grid">
        <section className="settings-card">
          <h2>Profil ve hedef aralığı</h2>
          <p>Etiketler bu aralığa göre yorumlanır. Değişiklikler yalnızca gelecekteki analizleri etkiler.</p>
          <div className="field">
            <label className="field-label" htmlFor="settings-name">
              Ad <span className="optional">(isteğe bağlı)</span>
            </label>
            <input
              id="settings-name"
              className="input"
              value={name}
              maxLength={40}
              placeholder="örn. Ece"
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="field">
            <span className="field-label">Ölçüm birimi</span>
            <Segmented
              ariaLabel="Ölçüm birimi"
              value={unit}
              onChange={changeUnit}
              options={[
                { value: 'mgdl', label: 'mg/dL' },
                { value: 'mmol', label: 'mmol/L' },
              ]}
            />
          </div>
          <div className="form-grid">
            <div className="field">
              <label className="field-label" htmlFor="settings-low">
                Alt sınır
              </label>
              <div className="input-with-unit">
                <input
                  id="settings-low"
                  type="number"
                  className="input"
                  inputMode="decimal"
                  step={unit === 'mmol' ? 0.1 : 1}
                  value={low}
                  onChange={(event) => setLow(event.target.value)}
                />
                <span>{glucoseUnitLabel(unit)}</span>
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="settings-high">
                Üst sınır
              </label>
              <div className="input-with-unit">
                <input
                  id="settings-high"
                  type="number"
                  className="input"
                  inputMode="decimal"
                  step={unit === 'mmol' ? 0.1 : 1}
                  value={high}
                  onChange={(event) => setHigh(event.target.value)}
                />
                <span>{glucoseUnitLabel(unit)}</span>
              </div>
            </div>
          </div>
          <p className="field-hint settings-hint">
            Şu an: {formatGlucose(settings.targetLow, settings.unit)}–
            {formatGlucose(settings.targetHigh, settings.unit)} {glucoseUnitLabel(settings.unit)}
          </p>
          <div className="settings-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={saveProfile}>
              Tercihleri kaydet
            </button>
          </div>
        </section>

        <section className="settings-card">
          <h2>Yedekleme</h2>
          <p>
            Verilerin cihazda. JSON yedeği tek dosyadır; başka bir tarayıcıya taşımak veya arşivlemek için kullan.
          </p>
          <div className="data-summary">
            <div className="data-row">
              <span>Yemek</span>
              <b>{meals.length}</b>
            </div>
            <div className="data-row">
              <span>Öğün kaydı</span>
              <b>{entries.length}</b>
            </div>
            <div className="data-row">
              <span>Etiketli kayıt</span>
              <b>{entries.filter((entry) => entry.cgm2h || entry.cgm4h).length}</b>
            </div>
          </div>
          <div className="field settings-password">
            <label className="field-label" htmlFor="backup-password">
              Şifreli yedek şifresi
            </label>
            <input
              id="backup-password"
              type="password"
              className="input"
              autoComplete="new-password"
              placeholder="En az 8 karakter"
              value={backupPassword}
              onChange={(event) => setBackupPassword(event.target.value)}
            />
            <p className="field-hint">Şifre cihazda saklanmaz. Kaybedersen dosya açılamaz.</p>
          </div>
          <div className="settings-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={exportBackup}>
              <Icon name="download" size={15} />
              JSON indir
            </button>
            <button
              type="button"
              className="btn btn-quiet btn-sm"
              onClick={() => void exportEncrypted()}
              disabled={backupPassword.length < 8 || exportingBackup}
            >
              <Icon name="shield" size={15} />
              {exportingBackup ? 'Hazırlanıyor…' : 'Şifreli indir'}
            </button>
            <button
              type="button"
              className="btn btn-quiet btn-sm"
              onClick={() => fileInput.current?.click()}
            >
              <Icon name="upload" size={15} />
              Yedekten geri yükle
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void importFile(file);
                event.target.value = '';
              }}
            />
          </div>
          <p className="settings-footnote">
            <Icon name="shield" size={13} />
            Yedek dosyası cihazından çıkmaz; yükleme tamamen tarayıcında yapılır.
          </p>
        </section>

        <section className="settings-card">
          <h2>CGM köprüsü</h2>
          <p>
            Nightscout JSON veya tarih/glukoz CSV dosyanı seç. Okumalar cihazdan çıkmaz; yalnızca boş 2. ve 4. saat
            etiketleri, en yakın okuma ±45 dakika içindeyse doldurulur.
          </p>
          <div className="settings-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => cgmInput.current?.click()}>
              <Icon name="upload" size={15} />
              CGM dosyası seç
            </button>
            <input
              ref={cgmInput}
              type="file"
              accept=".csv,.json,text/csv,application/json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void importCgm(file);
                event.target.value = '';
              }}
            />
          </div>
          <p className="settings-footnote">
            <Icon name="info" size={13} />
            Eşleştirme tahmindir; etiketleri uygulamadan önce özet ekranını oku. Bu bir doz veya tedavi önerisi değildir.
          </p>
        </section>

        <section className="settings-card">
          <h2>Cihaz ve depolama</h2>
          <p>IndexedDB bu tarayıcıda yaklaşık {formatBytes(storage.usage)} kullanıyor.</p>
          <div className="storage-visual">
            <div className="storage-visual-head">
              <span>Yerel kullanım</span>
              <b>{formatBytes(storage.usage)}</b>
            </div>
            <div className="storage-bar storage-bar-lg">
              <span style={{ width: `${Math.max(2, quotaPercent)}%` }} />
            </div>
            <div className="storage-visual-foot">
              <span>{storage.quota ? `${formatBytes(storage.quota)} tarayıcı kotası` : 'Kota bilgisi yok'}</span>
              <span>{storage.persisted ? 'Kalıcı depolama açık' : 'Kalıcı değil'}</span>
            </div>
          </div>
          <div className="settings-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handlePersist}
              disabled={storage.persisted}
            >
              <Icon name="shield" size={15} />
              {storage.persisted ? 'Koruma açık' : 'Kalıcı depolama iste'}
            </button>
            {installable && !isStandalone() && (
              <button type="button" className="btn btn-quiet btn-sm" onClick={handleInstall}>
                <Icon name="download" size={15} />
                Uygulamayı yükle
              </button>
            )}
          </div>
          <p className="settings-footnote">
            <Icon name="info" size={13} />
            Kalıcı depolama, tarayıcının yer açmak için verileri silmesini zorlaştırır. Yedek yine de en güvenli
            yöntemdir.
          </p>
        </section>

        <section className="settings-card">
          <h2>Veri araçları</h2>
          <p>Örnek hafızayla denemek veya her şeyi sıfırdan başlatmak için.</p>
          <div className="settings-actions settings-actions-column">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setReportOpen(true)}>
              <Icon name="chart" size={15} />
              Klinik özet / PDF
            </button>
            <button type="button" className="btn btn-quiet btn-sm" onClick={handleDemo}>
              <Icon name="spark" size={15} />
              Örnek verileri ekle
            </button>
            <button type="button" className="btn btn-quiet btn-sm danger-text" onClick={handleClear}>
              <Icon name="trash" size={15} />
              Tüm kayıtları sil
            </button>
          </div>
          <div className="about-block">
            <Logo compact />
            <div>
              <b>SokeriPlate</b>
              <span>Sürüm 1.0 · yerel öncelikli PWA</span>
            </div>
          </div>
        </section>
      </div>

      <section className="settings-card settings-disclaimer">
        <span className="disclaimer-icon">
          <Icon name="info" size={18} />
        </span>
        <div>
          <h2>Önemli not</h2>
          <p>
            SokeriPlate bir tıbbi cihaz değildir; tanı, tedavi veya insülin dozu önerisi sunmaz. Gösterilen tüm
            ortalamalar kendi kayıtlarından türetilir ve yalnızca geçmişi özetler. Tedavi kararlarını diyabet
            ekibinle birlikte ver. Acil durumlarda yerel acil sağlık hizmetlerine başvur.
          </p>
        </div>
      </section>

      <Modal
        open={pendingImport !== null}
        onClose={() => {
          if (!applyingImport) setPendingImport(null);
        }}
        title="Yedek hazır"
        subtitle="Nasıl geri yükleneceğini seç."
        footer={
          <>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setPendingImport(null)}
              disabled={applyingImport !== null}
            >
              İptal
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void applyImport('merge')}
              disabled={applyingImport !== null}
            >
              {applyingImport === 'merge' ? 'Birleştiriliyor…' : 'Mevcutla birleştir'}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void applyImport('replace')}
              disabled={applyingImport !== null}
            >
              {applyingImport === 'replace' ? 'Değiştiriliyor…' : 'Yedekle değiştir'}
            </button>
          </>
        }
      >
        {pendingImport && (
          <div className="import-preview">
            <div className="data-summary">
              <div className="data-row">
                <span>Yemek</span>
                <b>{pendingImport.meals.length}</b>
              </div>
              <div className="data-row">
                <span>Öğün kaydı</span>
                <b>{pendingImport.entries.length}</b>
              </div>
              <div className="data-row">
                <span>Yedek tarihi</span>
                <b>{new Date(pendingImport.exportedAt).toLocaleDateString('tr-TR')}</b>
              </div>
            </div>
            <p className="settings-footnote">
              <Icon name="info" size={13} />
              Birleştirme mevcut profili ve hedefleri korur; aynı kimlikli kayıtlarda yedekteki sürüm geçerli olur.
              Değiştirme, bu cihazdaki tüm kayıtların yerine yedeği koyar.
            </p>
          </div>
        )}
      </Modal>

      <Modal
        open={encryptedFile !== null}
        onClose={closeEncrypted}
        title="Şifreli yedek"
        subtitle="Dosyayı açmak için yedek şifresini gir."
        footer={
          <>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={closeEncrypted}
            >
              İptal
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void unlockBackup()}
              disabled={!unlockPassword || unlocking}
            >
              {unlocking ? 'Açılıyor…' : 'Şifreyi çöz'}
            </button>
          </>
        }
      >
        <div className="field">
          <label className="field-label" htmlFor="unlock-password">
            Yedek şifresi
          </label>
          <input
            id="unlock-password"
            type="password"
            className="input"
            autoComplete="current-password"
            value={unlockPassword}
            onChange={(event) => setUnlockPassword(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void unlockBackup();
            }}
          />
        </div>
      </Modal>

      <ClinicalReport open={reportOpen} onClose={() => setReportOpen(false)} />

      {dialog}
    </>
  );
}
