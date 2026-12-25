# M9 · 《集成工造 Eforge》NSIS 安装器自定义脚本（计划书 §6）。
#
# 由 eforge-builder.yml 的 `nsis.include` 引入，electron-builder 会在
# app-builder-lib/templates/nsis/installer.nsi 的相应位置插入这些宏。
#
# 目标（§6「可选 nsis」）：
# 1. 默认安装目录 = E:\Eforge（perMachine 安装，用户可在目录页改）；
# 2. 卸载时保留 exe 同目录的 data/（便携数据目录），并明确提示玩家数据未删；
# 3. 安装/卸载都不得触碰 C 盘用户目录（data/ 由 desktop/eforge-desktop-identity.cjs 固定到
#    exe 同目录，Electron 默认的 %APPDATA%\集成工造 从不被创建）。
#
# 实现说明：
# - `customInit` 在 initMultiUser（已设置 $INSTDIR）之后、目录页之前执行，
#   因此这里改 $INSTDIR 就是目录页的初始值，且 `/D=` 参数已在 multiUser.nsh 中处理过——
#   若命令行显式给了 /D=，则不再覆盖（尊重静默安装的显式路径）。
# - 默认盘符 E: 不存在时（少数只有 C 盘的机器）回退到 electron-builder 的 perMachine 默认值，
#   避免安装到不存在的盘。

!include "FileFunc.nsh"

!define EFORGE_DEFAULT_INSTALL_DRIVE "E:"
!define EFORGE_DEFAULT_INSTALL_DIR "E:\Eforge"

; ---------------------------------------------------------------------------
; 安装期：默认目录改为 E:\Eforge
; ---------------------------------------------------------------------------
!macro customInit
  ; 只有当前 $INSTDIR 仍是 electron-builder 的默认值（$PROGRAMFILES64\<APP_FILENAME>）
  ; 时才覆盖；命令行 /D= 或注册表里的既有安装路径都保持原样。
  ${If} $INSTDIR == "$PROGRAMFILES64\${APP_FILENAME}"
  ${OrIf} $INSTDIR == "$PROGRAMFILES\${APP_FILENAME}"
    ; E: 盘存在才用 E:\Eforge，否则保留默认（不要装到不存在的盘）。
    ${If} ${FileExists} "${EFORGE_DEFAULT_INSTALL_DRIVE}\*.*"
      StrCpy $INSTDIR "${EFORGE_DEFAULT_INSTALL_DIR}"
    ${EndIf}
  ${EndIf}
!macroend

; ---------------------------------------------------------------------------
; 安装期：完成页提示数据目录位置（便携 data/ 与安装目录分离的说明）
; ---------------------------------------------------------------------------
!macro customInstall
  ; 记录安装目录，供卸载器定位 data/（卸载器读注册表的 InstallLocation 即可，
  ; 这里额外把「数据保留」策略写进安装日志，方便玩家排查）。
  DetailPrint "游戏数据目录：$INSTDIR\data（卸载时保留）"
!macroend

; ---------------------------------------------------------------------------
; 卸载期：保留 exe 同目录的 data/，并在结束时提示
; ---------------------------------------------------------------------------
; electron-builder 默认在卸载段执行 `RMDir /r $INSTDIR`（见 uninstaller.nsh）。
; 若直接让它删，玩家的存档（$INSTDIR\data\saves、snapshots、logs）会一起消失。
; 这里用 customRemoveFiles 接管删除流程：
;   1. 先把 $INSTDIR\data 整体移到临时目录；
;   2. 删掉 $INSTDIR 其余内容；
;   3. 把 data 移回 $INSTDIR\data。
; 升级（isUpdated）时 electron-builder 走的是 atomicRMDir + restoreFiles，
; 不经过本宏的删除分支语义，因此这里只需处理真正的卸载。

!macro customRemoveFiles
  ${If} ${isUpdated}
    ; 升级路径：保持 electron-builder 默认行为（旧文件已被原子移走，随后由新安装覆盖）。
    RMDir /r $INSTDIR
  ${Else}
    ; 真正的卸载：先把 data/ 挪出来。
    StrCpy $R9 "$PLUGINSDIR\eforge-keep-data"
    CreateDirectory "$R9"
    ${If} ${FileExists} "$INSTDIR\data\*.*"
      Rename "$INSTDIR\data" "$R9\data"
    ${EndIf}

    SetOutPath $TEMP
    RMDir /r $INSTDIR

    ; 还原 data/：$INSTDIR 已被删除，重建后把数据放回去。
    ${If} ${FileExists} "$R9\data\*.*"
      CreateDirectory "$INSTDIR"
      Rename "$R9\data" "$INSTDIR\data"
    ${EndIf}
  ${EndIf}
!macroend

!macro customUnInstall
  ${IfNot} ${isUpdated}
    ; 卸载器运行在 $PLUGINSDIR 已被清理之后的阶段，这里只做提示；
    ; 实际保留逻辑在 customRemoveFiles 中完成。
    DetailPrint "已保留游戏数据目录：$INSTDIR\data"
  ${EndIf}
!macroend

; ---------------------------------------------------------------------------
; 卸载完成页：明确告知玩家存档未被删除
; ---------------------------------------------------------------------------
!macro customUnInstallSection
  ${IfNot} ${isUpdated}
    ${If} ${FileExists} "$INSTDIR\data\*.*"
      MessageBox MB_ICONINFORMATION|MB_OK "《集成工造》已卸载。$\r$\n$\r$\n你的存档与日志仍保留在：$\r$\n$INSTDIR\data$\r$\n$\r$\n如需彻底清除，请手动删除该目录。"
    ${EndIf}
  ${EndIf}
!macroend
