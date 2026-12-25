import {EditorView, basicSetup} from "codemirror";
import {keymap} from "@codemirror/view";
import {EditorState, Compartment, Text as CMText} from "@codemirror/state"
import {indentWithTab} from "@codemirror/commands"

import {javascript} from "@codemirror/lang-javascript";
import {html} from "@codemirror/lang-html";
import {css} from "@codemirror/lang-css";
import {xml} from "@codemirror/lang-xml";
import {json} from "@codemirror/lang-json";
import {markdown} from "@codemirror/lang-markdown";
import {wast} from "@codemirror/lang-wast";
import {languages} from "@codemirror/language-data";

import {settingsElementMap} from "./settings.js";

//important global variables
const fileTypeMap = {
  javascript: 'text/javascript',
  html: 'text/html',
  css: 'text/css',
  xml: 'application/xml',
  json: 'application/json',
  markdown: 'text/markdown',
  wast: 'text/plain',
  generic: '',
}

let currentFile = 0;

let liveEditEnabled = false;

let currentDir = {
  handle: undefined,
  structure: {}
}

let avalableLanguages = {
  javascript: javascript,
  markdown: markdown,
  html: html,
  css: css,
  xml: xml,
  json: json,
  wast: wast,
  generic: markdown
}

console.log(avalableLanguages);

//get elements

//buttons
const file = {
  menu: document.getElementById('file-menu-container'),
  save: document.getElementById('file-save'),
  saveAs: document.getElementById('file-save-as'),
  download: document.getElementById('file-download'),
  open: document.getElementById('file-file-input'),
  openButton: document.getElementById('file-open'),
  openDir: document.getElementById('file-open-dir'),
  rename: document.getElementById('file-rename'),
  setType: document.getElementById('file-set-type'),
  setTypeSelect: document.getElementById('file-set-type-select'),
  new: document.getElementById('file-new')
}

const edit = {
  menu: document.getElementById('edit-menu-container'),
  copyFile: document.getElementById('edit-copy-file'),
  paste: document.getElementById('edit-paste')
}

const view = {
  menu: document.getElementById('view-menu-container'),
  tabSetSize: document.getElementById('view-tab-set-size')
}

const tabbarListEl = document.getElementById('tabbar-container');
let tabbarList = Array.from(tabbarListEl.children);

console.log(tabbarListEl, tabbarList);

const editorContainer = document.getElementById('editor-container');

let tabs = [];

function defaultNewFile() {
  //This is up here because it only returns a single value- really, it's an object value rather than a utility function
  return {
    name: 'untitled' + tabs.length + '.html',
    file: new File([], "untitled.html", {type: fileTypeMap.html}),
    type: fileTypeMap.html,
    handle: undefined
  };
};


const settingsSaveButton = document.getElementById('settings-save-button');

//display elements
const fileNameDisplay = document.getElementById('display-filename');
const fileSaveStatus = {
  el: document.getElementById('display-file-save-status'),
  status: "saved"
};

//menu button event handlers
file.save.addEventListener('pointerdown', () => saveFile(false));
file.saveAs.addEventListener('pointerdown', () => saveFile(true));

file.rename.addEventListener('pointerdown', () => {
  let newName = window.prompt('Rename file to:', tabs[currentFile].name);
  tabs[currentFile].name = newName;
  updateFileNameDisplay();
});

file.openButton.addEventListener('pointerdown', async function() {
  if(liveEditEnabled) {
    let fileHandle = await window.showOpenFilePicker({multiple: false});
    if(window.confirm('Are you sure you want to open this file?')) {
      let newFile = {};
      newFile.handle = fileHandle[0];
      newFile.name = newFile.handle.name;
      newFile.file = await newFile.handle.getFile();
      newFile.type = newFile.file.type;
      setType(newFile.type);
      let fileText = await newFile.file.text();
      updateEditorDisplay(fileText);
      addTab(newFile);
    }
  }
});

file.open.addEventListener('change', async function(event) {
  let confirmed = window.confirm('Are you sure?');
  if(confirmed) {
    let fileText = await file.open.files[0].text();
    let newFile = {};
    newFile.file = file.open.files[0];
    newFile.name = file.open.value.slice(12);
    newFile.type = file.open.files[0].type;
    setType(newFile.type);
    updateEditorDisplay(fileText);
    addTab(newFile);
  }
});

file.new.addEventListener('pointerdown', () => {
  let newFile = defaultNewFile();
  editView.dispatch({
    changes: {from: 0, to: editView.state.doc.length, insert: ''}
  });
  addTab(newFile);
});

file.setTypeSelect.addEventListener('input', (event) => {
  tabs[currentFile].type = event.target.value;
  setType(event.target.value);
});

/*file.openDir.addEventListener('pointerdown', async function() {
  currentDir.handle = await window.showDirectoryPicker({mode: "readwrite"});
  console.log(currentDir);
  
  currentDir.structure = await getDirStructure(currentDir.handle);
  console.log(currentDir.structure);
}); Finish later*/

edit.copyFile.addEventListener('pointerdown', () => {
  navigator.clipboard.writeText(getEditorContents(editView));
});

edit.paste.addEventListener('pointerdown', () => {
  navigator.clipboard.readText().then((text) => {
    console.log('clipboard: ', text);
    //TODO: implement this
  });
});

view.tabSetSize.addEventListener('pointerdown', () => {
  reconfigureTabSize(Number(window.prompt('Set tab spacing')));
});

settingsSaveButton.addEventListener('pointerdown', () => {
  updateSettings(true);
});

//other event handlers
editorContainer.addEventListener('keydown', (e) => {
  fileSaveStatus.el.innerText = " *";
  fileSaveStatus.status = "unsaved";
});

window.addEventListener('keydown', (e) => {
  if(e.ctrlKey && e.key === "s") {
    e.preventDefault();
    saveFile(false);
  }
});

//utility functions

function setType(type) {
  console.log('starting SetType()');
  console.log('type: ' + type);
  if(type.includes("/")) {
    console.log('Type includes /');
    const keys = Object.keys(fileTypeMap);
    const values = Object.values(fileTypeMap);
    const lookupType = keys[values.indexOf(type)];
    console.log(lookupType);
    editView.dispatch({
      effects: language.reconfigure(avalableLanguages[lookupType]())
    });
    console.log('Highlighting set');
  } else if(type === '') {
    console.log('Blank MIME type; assuming generic text file');
    window.alert('No type detected. Opening as a generic text file');
    editView.dispatch({
      effects: language.reconfigure(avalableLanguages.generic())
    });
  } else {
    console.log('Type does not include /');
    editView.dispatch({
      effects: language.reconfigure(avalableLanguages[type]())
    });
    console.log('Highlighting set');
  }
}

async function saveFile(saveAs) {
  let cf = tabs[currentFile];
  cf.file = convertEditorToBlob(editView, cf.name, cf.type);
  if(liveEditEnabled) {
    if((cf.handle !== undefined) && !(saveAs)) {
      let stream = await cf.handle.createWritable();
      stream.seek(0);
      stream.write(cf.file);
      stream.close();
    } else {
      cf.handle = await window.showSaveFilePicker({
        startIn: cf.handle,
        suggestedName: cf.name
      });
      cf.name = cf.handle.name;
      updateFileNameDisplay();
      if(saveAs) { //Yes, it's recusrive. No, it won't be called more than once.
        saveFile(false);
      }
    }
  }
  URL.revokeObjectURL(tabs[currentFile].file);
  file.download.href = URL.createObjectURL(tabs[currentFile].file);
  file.download.download = tabs[currentFile].name;
  fileSaveStatus.el.innerText = "";
  fileSaveStatus.status = "saved";
}

function updateEditorDisplay(fileText) {
  updateFileNameDisplay();
  editView.dispatch({
    changes: {from: 0, to: editView.state.doc.length, insert: fileText}
  });
}

function updateTabBarList() {
  tabbarList = Array.from(tabbarListEl.children);
}

function addTab(fileObject) {
  const tab = createTabBarItem(fileObject);
  tabbarListEl.append(tab);
  updateTabBarList();
  tabs.push(fileObject);
  currentFile = tabs.length - 1;
  updateFileNameDisplay();
}

addTab(defaultNewFile());

function createTabBarItem(fileObject) {
  const li = document.createElement('li');
  li.value = tabbarList.length;
  li.className = "tabbar-li";
  const button = document.createElement('button');
  button.addEventListener('pointerdown', async function () {
    tabs[currentFile].file = convertEditorToBlob(editView, tabs[currentFile].name, tabs[currentFile].type); //save contents of current file to its object so it doesn't get overwritten when tabs are switched
    currentFile = tabbarList.indexOf(this.parentElement);
    const fileObj = await tabs[currentFile].file.text();
    updateEditorDisplay(fileObj);
  });
  button.innerText = fileObject.name;
  button.className = "tabbar-button";
  const closeButton = document.createElement('button');
  closeButton.addEventListener('pointerdown', async function () {
    if(tabs.length > 1) {
      console.log("tab closed");
      currentFile = (currentFile === 0)? 0 : currentFile - 1;
    
      tabs.splice(tabbarList.indexOf(this.parentElement), 1);
      this.parentElement.remove();
    
      updateTabBarList();
      const fileText = await tabs[currentFile].file.text();
      updateEditorDisplay(fileText);
    } else {
      console.error("Can't delete tab with only one tab");
    }
  });
  closeButton.innerText = "X";
  closeButton.className = "deny-button close-tab";

  li.append(button, closeButton);

  return li;
}

function findFileTab(fileObject) {
  const index = tabs.indexOf(fileObject);
  return tabbarList[index];
}

function updateFileNameDisplay() {
  let newFileName = tabs[currentFile].name
  fileNameDisplay.innerText = newFileName;
  tabbarList[currentFile].children[0].innerText = newFileName;
}
updateFileNameDisplay(); //Call immedately to show the default

async function getDirStructure(dirHandle) {
  let obj = {};
  for await (const [key, value] of dirHandle.entries()) {
    console.log(obj);
    console.log(key);
    obj[key] = value;
  }
  return obj;
}

function getEditorContents(editorView) {
  if(!(editorView.state.doc.text === undefined)) {
    return editorView.state.doc.text.join('\n');
  } else {
    //console.log(editorView.state.doc);
    return editorView.state.doc.children.join('\n');
  }
  //console.log(editorView.state.doc);
}

function convertEditorToBlob(editorView, name, type) {
  let contents = getEditorContents(editorView);
  return new File([contents], name, {type: type, endings: 'transparent'});
}

//text editor code
let language = new Compartment();
let tabSize = new Compartment();

let state = EditorState.create({
  extensions: [
    basicSetup,
    language.of(html()),
    tabSize.of(EditorState.tabSize.of(2)),
    keymap.of([indentWithTab])
  ],
});
let editView = new EditorView({
  state,
  parent: editorContainer
});

function reconfigureTabSize(size) {
  console.log(EditorState.tabSize.of(size));
  editView.dispatch({
    effects: tabSize.reconfigure(EditorState.tabSize.of(size)),
    reconfigured: true
  });
}

function setSettings(updateMenu, ...settingsArray) {
  file.menu.style.display = settingsArray[0];
  edit.menu.style.display = settingsArray[1];
  view.menu.style.display = settingsArray[2];

  liveEditEnabled = settingsArray[3];
  file.open.disabled = settingsArray[3];
  reconfigureTabSize(settingsArray[4]);

  

  if(updateMenu) {
    settingsElementMap.toolbar.file.showFileMenu.checked = (settingsArray[0] === 'block')? true : false;
    settingsElementMap.toolbar.edit.showEditMenu.checked = (settingsArray[1] === 'block')? true : false;
    settingsElementMap.toolbar.view.showViewMenu.checked = (settingsArray[2] === 'block')? true : false;
    settingsElementMap.toolbar.file.openLiveFile.checked = settingsArray[3];
  }

  localStorage.setItem("EditorSettings", JSON.stringify(settingsArray));
}

function updateSettings(fromUI) {
  if(fromUI) {
    setSettings(
      false,
      (settingsElementMap.toolbar.file.showFileMenu.checked)? 'block' : 'none',
      (settingsElementMap.toolbar.edit.showEditMenu.checked)? 'block' : 'none',
      (settingsElementMap.toolbar.view.showViewMenu.checked)? 'block' : 'none',
      settingsElementMap.toolbar.file.openLiveFile.checked,
      settingsElementMap.editor.tabSetSize.valueAsNumber
    );
  } else {
    const localSettings = JSON.parse(localStorage.getItem("EditorSettings"));
    setSettings(true, ...localSettings);
  }
}
updateSettings(false);