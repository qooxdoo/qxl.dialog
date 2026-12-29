import {ClientFunction, Selector} from "testcafe";
import {IdSelector, QxSelector} from "./adapters/TestCafe";

fixture `Testing dialog widgets`
  .page `http://127.0.0.1:8080`;

const simpleDialogs = ['alert','warning','error'];
test('Simple dialogs: ' + simpleDialogs.join(', '), async t => {
  for (let type of simpleDialogs){
    let launchButton = IdSelector(`buttons/${type}`);
    let popupWindow  = IdSelector(`buttons/${type}/dialog`);
    let okButton     = IdSelector(`buttons/${type}/dialog/buttons/ok`);
    // click on button to see popup window
    await t
      // click on button to see popup window
      .click(launchButton)
      .expect(popupWindow.visible).ok()
      // click on the popup windows "OK" button to close it
      .click(okButton)
      .expect(popupWindow.visible).notOk();
  }
});

for( let buttonName of ['yes','no']){
  test(`Confirm dialog's '${buttonName}' button`, async t => {
    const launchButton = IdSelector('buttons/confirm');
    const popupWindowId = 'buttons/confirm/dialog1';
    const qxPopupWindow = QxSelector(IdSelector(popupWindowId));
    const buttonId = popupWindowId + '/buttons/' + buttonName;
    const dialogButton = IdSelector(buttonId);
    await t
      .click(launchButton)
      // this opens the confirm dialog
      .expect(qxPopupWindow.getQxProperty('visibility')).eql('visible')
      // this clicks on "yes" and "no"
      .click(dialogButton);
      // this should close the confirm dialog and open another one, test currently not working
      //.expect(tcPopupWindow.visible).notOk();
  });
};

test(`Prompt`, async t => {
  const launchButton = IdSelector('buttons/prompt');
  const popupWindow1  = QxSelector(IdSelector('buttons/prompt/dialog1'));
  const okLabel1 = QxSelector(popupWindow1).findButtonLabelWithText('OK');
  const popupWindow2 = QxSelector(IdSelector('buttons/prompt/dialog2'));
  const okLabel2 = QxSelector(popupWindow2).findButtonLabelWithText('OK');
  const text = "abc01234567890" ;
  //const displayedText = QxSelector(popupWindow2).findButtonLabelWithText(text);

  await t
    .click(launchButton)
    .expect(popupWindow1.visible).ok()
    .typeText(popupWindow1.find("input"), text)
    .click(okLabel1)
    .expect(popupWindow1.visible).notOk()
    .expect(popupWindow2.visible).ok()
    .click(okLabel2)
    .expect(popupWindow1.visible).notOk()
});

test(`Login`, async t => {
  const launchButton  = IdSelector('buttons/login');
  const loginWindow   = IdSelector('buttons/login/window');
  const loginButton   = IdSelector('buttons/login/window/buttons/login');
  const usernameField = IdSelector('buttons/login/window/form/username');
  const passwordField = IdSelector('buttons/login/window/form/password');
  const errorPopup    = QxSelector(IdSelector('buttons/login/window/error'));
  const successPopup  = QxSelector(IdSelector('buttons/login/window/success'));

  await t
    .click(launchButton)
    .expect(loginWindow.visible).ok()
    .typeText(usernameField, "wrong user")
    .typeText(passwordField, "wrong password")
    .click(loginButton)
    .expect(errorPopup.visible).ok()
    .click(errorPopup.findButtonLabelWithText('OK'))
    .expect(errorPopup.visible).notOk()
    .typeText(usernameField, " ")
    .typeText(usernameField, "demo")
    .typeText(passwordField, " ")
    .typeText(passwordField, "demo")
    .click(loginButton)
    .expect(successPopup.visible).ok()
    .click(successPopup.findButtonLabelWithText('OK'))
    .expect(loginWindow.visible).notOk()
});

test('Fill out form', async t => {
  let buttonId = 'buttons/form';
  let formId = buttonId + "/dialog";
  await t
    .click(IdSelector(buttonId))
    .expect(IdSelector(formId).visible).ok()
    .typeText(IdSelector(formId + '/form/username'), 'John Doe')
    .typeText(IdSelector(formId + '/form/address'), '1 Infinite Loop')
    .typeText(IdSelector(formId + '/form/commands'), "rm -rf /\nshutdown now\necho That's it.")
    .click(IdSelector(formId + '/buttons/ok'));
});

fixture `Escape key`
  .page `http://127.0.0.1:8080`;

test('Escape does not reach an alert that is already closed', async t => {
  const focused = Selector(() => document.activeElement);
  await t
    .click(IdSelector('buttons/alert'))
    .click(IdSelector('buttons/alert/dialog/buttons/ok'))
    .pressKey('tab')
    .expect(focused.innerText).contains('Warning')
    // the closed alert must not give the focus back to its launch button again
    .pressKey('esc')
    .expect(focused.innerText).contains('Warning');
});

test('Escape closes only the topmost dialog', async t => {
  const dialog = type => Selector(`div[qxclass='qxl.dialog.${type}']`);
  // the prompt is on top although it is created before the confirm dialog
  const openTwoMoreDialogs = ClientFunction(() => {
    const prompt = new qxl.dialog.Prompt({ message: 'Prompt' });
    qxl.dialog.Dialog.confirm('Confirm').setAllowCancel(true);
    prompt.open();
  });
  await t.click(IdSelector('buttons/alert'));
  await openTwoMoreDialogs();
  // keys only arrive if a widget has the focus, hence the clicks
  const caption = { offsetX: 20, offsetY: 8 };
  await t
    .click(dialog('Prompt').find('input'))
    .pressKey('esc')
    .expect(dialog('Prompt').visible).notOk()
    .expect(dialog('Confirm').visible).ok()
    .expect(dialog('Alert').visible).ok()
    .click(dialog('Confirm'), caption)
    .pressKey('esc')
    .expect(dialog('Confirm').visible).notOk()
    .expect(dialog('Alert').visible).ok()
    .click(dialog('Alert'), caption)
    .pressKey('esc')
    .expect(dialog('Alert').visible).notOk();
});

test('Escape does not reach an embedded form below a dialog', async t => {
  const openFormAndAlert = ClientFunction(() => {
    window.embeddedForm = qxl.dialog.DialogEmbed.form('Form', {});
    qx.core.Init.getApplication().getRoot().add(window.embeddedForm);
    qxl.dialog.Dialog.alert('Alert');
  });
  const isFormVisible = ClientFunction(() => window.embeddedForm.isVisible());
  const alert = Selector("div[qxclass='qxl.dialog.Alert']");
  await t.click(IdSelector('buttons'), { offsetX: 1, offsetY: 1 });
  await openFormAndAlert();
  await t
    .click(alert, { offsetX: 20, offsetY: 8 })
    .pressKey('esc')
    .expect(alert.visible).notOk()
    .expect(isFormVisible()).ok();
});

test('Escape answers a confirm dialog that cannot be cancelled with "no"', async t => {
  await t
    .click(IdSelector('buttons/confirm'))
    .pressKey('esc')
    .expect(Selector("div[qxclass='qx.ui.basic.Label']").withText('Your answer was: false').visible).ok();
});
