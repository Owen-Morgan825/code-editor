const settingsElementMap = {
  toolbar: {
    file: {
      showFileMenu: document.getElementById('settings-toolbar-file-show-menu'),
      openLiveFile: document.getElementById('settings-toolbar-file-open-live')
    },
    edit: {
      showEditMenu: document.getElementById('settings-toolbar-edit-show-menu')
    },
    view: {
      showViewMenu: document.getElementById('settings-toolbar-view-show-menu')
    }
  },
  editor: {
    tabSetSize: document.getElementById('settings-editor-tab-set-size')
  },
  webpage: {
    theme: document.getElementById('settings-webpage-dark-mode')
  }
}

export { settingsElementMap };