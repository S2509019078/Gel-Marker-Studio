# Gel Marker Studio 3.3.8

浏览器中的凝胶电泳图像整理与科研周报排版工具。下载 `index.html` 后可直接在现代浏览器中打开，无需安装或启动服务器。

支持导入 8/16 位 TIFF、PNG、JPEG 和 WebP；调整图像、识别与编辑泳道、标注 Marker 和分组，并导出 PNG、TIFF、SVG 或包含可编辑文字和线条的 PowerPoint。周报工作台可将多张图整理为 PPT。

周报工作台可导出图件清单 CSV，记录已选图件的页码、图号、图注、来源文件名及区域。清单不包含原图或处理参数，不能代替项目文件和“原图与处理记录 ZIP”；临时添加的图片在页面关闭后不会保留。

图像和项目在浏览器本地处理。建议保存项目文件并保留原始图像；自动识别结果和 Marker 标注需人工核对。对图像的裁切、拼接及调整应遵循所在机构和期刊的科研诚信要求，并在需要时说明处理方式。内置示例为程序生成的示意图，不是实验结果。

## 参考与致谢

本项目参考了 [GelFigure](https://github.com/poplarity/GelFigure) 的凝胶图处理思路。源码注明形态学开运算及投影处理参考 GelFigure 0.6.11；感谢 poplarity 和 GelFigure 贡献者。GelFigure 采用 MIT 许可，其版权声明和许可见 [LICENSE-GelFigure.txt](LICENSE-GelFigure.txt)，也保留在 `index.html` 末尾。

## 许可

本项目原创部分以 [MIT License](LICENSE) 发布，版权归 Ho 所有。第三方组件各自的许可和版权声明保留在 `index.html` 末尾，包括 GeoTIFF.js、pako、LERC 等；使用或再分发时也应遵守相应条款。
