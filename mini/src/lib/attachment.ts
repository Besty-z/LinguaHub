import { token } from './session';

/** 线下附件类型：按扩展名区分图片与 PDF，其余按图片处理。 */
export function attachmentKind(url: string): 'image' | 'pdf' {
  return /\.pdf(?:$|[?#])/i.test(url) ? 'pdf' : 'image';
}

/** 支持的线下附件扩展名（与后端 MIME 白名单一致）。 */
export const ATTACHMENT_EXTENSIONS = /\.(jpe?g|png|webp|pdf)$/i;

/** 下载后用微信内置文档查看器打开 PDF 附件。 */
export function openAttachment(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    wx.downloadFile({
      url,
      header: token() ? { Authorization: `Bearer ${token()}` } : {},
      success(res) {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error('附件下载失败，请稍后重试'));
          return;
        }
        wx.openDocument({
          filePath: res.tempFilePath,
          showMenu: true,
          success: () => resolve(),
          fail: () => reject(new Error('附件打开失败，请更换设备重试')),
        });
      },
      fail: () => reject(new Error('附件下载失败，请检查网络')),
    });
  });
}
