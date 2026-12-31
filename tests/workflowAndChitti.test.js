import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('Android APK workflow reliability', () => {
  const workflow = read('../.github/workflows/android.yml');

  it('does not cancel an in-flight APK build when a newer commit is pushed', () => {
    expect(workflow).toContain('cancel-in-progress: false');
    expect(workflow).not.toMatch(/cancel-in-progress:\\s*true/);
  });

  it('verifies the signed APK before uploading the installable artifact', () => {
    const verify = workflow.indexOf('- name: Verify APK signature and size');
    const upload = workflow.indexOf('- name: Upload installable APK');
    expect(verify).toBeGreaterThan(-1);
    expect(upload).toBeGreaterThan(verify);
    expect(workflow).toContain('verify --verbose "$APK"');
    expect(workflow).toContain('name: TR-PersonalAccountant-APK');
    expect(workflow).toContain('android/app/build/outputs/apk/debug/TR-PersonalAccountant.apk');
  });

  it('builds and uploads a release APK only after all signing secrets are supplied and the APK verifies', () => {
    expect(workflow).toContain('RELEASE_KEYSTORE_BASE64: ${{ secrets.RELEASE_KEYSTORE_BASE64 }}');
    expect(workflow).toContain('RELEASE_KEYSTORE_PASSWORD: ${{ secrets.RELEASE_KEYSTORE_PASSWORD }}');
    expect(workflow).toContain('RELEASE_KEY_ALIAS: ${{ secrets.RELEASE_KEY_ALIAS }}');
    expect(workflow).toContain('RELEASE_KEY_PASSWORD: ${{ secrets.RELEASE_KEY_PASSWORD }}');
    expect(workflow).toContain('assembleRelease');
    expect(workflow).toContain('verify --verbose "$APK"');
    expect(workflow).toContain("if: steps.release.outputs.available == 'true'");
    expect(workflow).toContain('name: TR-PersonalAccountant-release-apk');
    expect(workflow).toContain('trap \'rm -f "$KEYSTORE"\' EXIT');
  });

});

describe('Chitti taker serial history', () => {
  const patch = read('../scripts/patch-chitti.py');

  it('uses the original schedule serial when a taker is promoted to current serial one', () => {
    expect(patch).toContain('target.originalMemberSerial??currentRow?.serial??members.findIndex(m=>m.id===targetId)+1');
    expect(patch).toContain('takenMemberSerial:1');
    expect(patch).toContain('members=[taker,...members.filter(m=>m.id!==targetId)]');
  });

  it('allows each member one Taking action per Chitti cycle', () => {
    expect(patch).toContain('async function setMemberTaking(taking)');
    expect(patch).toContain('member.takingUsed');
    expect(patch).toContain('takingUsed:true');
    expect(patch).toContain('This member has already used their one Taking in this cycle');
    expect(patch).toContain('memberTakingActions');
    expect(patch).toContain('!member.takingUsed&&<button type="button" className="extraPrimary" onClick={()=>setMemberTaking(true)}');
    expect(patch).toContain('onClick={()=>setMemberTaking(false)}');
    expect(patch).toContain("t('చిట్టి తీసుకున్నట్లు నమోదు అయింది','Member marked as Taken')");
    expect(patch).toContain("t('చిట్టి తీసుకోలేదని నమోదు అయింది','Member marked as Non Taking')");
  });
});
