import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AutoDocHelper } from '@/helpers/auto-doc.helper';

describe('AutoDocHelper.findSimilarByName', () => {
  it('matches exact normalized names ignoring punctuation', () => {
    const match = AutoDocHelper.findSimilarByName(
      'Autentikasi & Otorisasi',
      ['Autentikasi Otorisasi'],
      (s) => s,
      0.72
    );
    assert.equal(match, 'Autentikasi Otorisasi');
  });

  it('merges genuine near-duplicates', () => {
    assert.equal(
      AutoDocHelper.findSimilarByName('Manajemen Users', ['Manajemen User'], (s) => s, 0.72),
      'Manajemen User'
    );
    assert.equal(
      AutoDocHelper.findSimilarByName(
        'Manajemen Pengguna Aplikasi',
        ['Manajemen Pengguna'],
        (s) => s,
        0.72
      ),
      'Manajemen Pengguna'
    );
    assert.equal(
      AutoDocHelper.findSimilarByName('PostgreSQL 16', ['PostgreSQL'], (s) => s, 0.75),
      'PostgreSQL'
    );
  });

  it('does not falsely merge distinct prefixed or suffixed names', () => {
    assert.equal(AutoDocHelper.findSimilarByName('Super Admin', ['Admin'], (s) => s, 0.8), null);
    assert.equal(
      AutoDocHelper.findSimilarByName('Project Manager', ['Manager'], (s) => s, 0.8),
      null
    );
    assert.equal(AutoDocHelper.findSimilarByName('React Native', ['React'], (s) => s, 0.75), null);
    assert.equal(
      AutoDocHelper.findSimilarByName('MySQL Workbench', ['MySQL'], (s) => s, 0.75),
      null
    );
  });

  it('does not inflate Dice score above 1 with repeated tokens', () => {
    assert.equal(AutoDocHelper.findSimilarByName('Log Log', ['Log Audit'], (s) => s, 0.72), null);
  });
});

describe('Activity diagram feature matching fallback', () => {
  it('falls back to combined featureName + activityName when featureName does not match closely', () => {
    const features = [
      { id: '1', feature_name: 'Manajemen User' },
      { id: '2', feature_name: 'Pembayaran Tagihan' }
    ];
    const featureName = 'Modul Keuangan';
    const activityName = 'Pembayaran Tagihan Bulanan';

    const directMatch =
      features.find((f) => f.feature_name.trim().toLowerCase() === featureName.toLowerCase()) ||
      AutoDocHelper.findSimilarByName(featureName, features, (f) => f.feature_name, 0.72);
    assert.equal(directMatch, null);

    const fallbackMatch = AutoDocHelper.findBestMatchingFeature(
      [featureName, activityName].filter(Boolean).join(' '),
      features,
      0
    );
    assert.equal(fallbackMatch.id, '2');
  });
});
