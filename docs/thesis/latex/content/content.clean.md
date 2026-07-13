## **MỤC LỤC** 

**DANH MỤC BẢNG..................................................................................................3 CHƯƠNG 1. MỞ ĐẦU.............................................................................................6** 1.1. Lý do chọn đề tài............................................................................................ 6 1.2. Mục tiêu của đề tài..........................................................................................7 1.3. Đối tượng và phạm vi nghiên cứu.................................................................. 8 1.4. Câu hỏi nghiên cứu.........................................................................................9 1.5. Phương pháp nghiên cứu và triển khai.........................................................10 1.6. Ranh giới đạo đức và an toàn....................................................................... 11 1.7. Mô hình thiết kế lab......................................................................................12 1.8. Liên hệ với OWASP Web Security Testing Guide....................................... 13 1.9. Đóng góp dự kiến của khóa luận..................................................................15 1.10. Cấu trúc khóa luận......................................................................................15 **CHƯƠNG 2. NỀN TẢNG KỸ THUẬT................................................................ 16** 2.1. HTTP như lớp nền của ứng dụng web..........................................................16 2.2. Origin và same-origin policy........................................................................17 2.3. HTTP caching...............................................................................................18 2.4. ETag và conditional request......................................................................... 19 2.5. Redirect và redirect topology....................................................................... 19 2.6. Encoding, decoding và canonicalization...................................................... 20 2.7. Unicode normalization................................................................................. 21 2.8. Proxy và intermediary.................................................................................. 22 2.9. HTTP/2 fundamentals...................................................................................23 2.10. Framework caching và Next.js...................................................................24 2.11. Side-channel và oracle................................................................................25 2.12. Threat model cho bộ lab.............................................................................26 2.13. Mô hình phòng thủ chung...........................................................................27 2.14. Nền tảng công cụ cho môi trường tái lập................................................... 27 2.15. Kết luận chương......................................................................................... 28 **CHƯƠNG 3. KỸ THUẬT SUCCESSFUL-ERRORS......................................... 29** 3.0. Tóm tắt điều hành.........................................................................................29 3.1. Mô tả vấn đề và mô hình đe dọa...................................................................30 3.1.1. Định nghĩa vấn đề................................................................................ 30 3.1.2. Phạm vi của chương.............................................................................31 3.1.3. Tài sản cần bảo vệ................................................................................31 

1 

3.1.4. Năng lực của đối thủ............................................................................ 32 3.1.5. Mục tiêu, tiêu chí thành công và điều gì còn không xác định..............32 3.2. Cơ chế kỹ thuật.............................................................................................33 3.2.1. Oracle hành vi và observable discrepancy [14], [22], [23], [24]......... 33 3.2.2. Các vector side-channel quan sát được................................................33 3.2.3. Logic gap..............................................................................................34 3.2.4. Primitive tấn công................................................................................ 35 3.2.5. Quan hệ với các công trình gốc [22], [23], [24]...................................35 3.2.6. Fault model.......................................................................................... 36 3.3. Thiết kế lab...................................................................................................36 3.3.1. Nguyên tắc thiết kế [18], [19], [20], [16].............................................36 3.3.2. Kiến trúc lab tham chiếu...................................................................... 37 3.3.3. Dữ liệu thí nghiệm............................................................................... 37 3.3.4. Instrumentation và ngăn xếp phần mềm.............................................. 37 3.3.5. Điều kiện chạy và phương pháp đo......................................................38 3.3.6. Checklist lặp lại....................................................................................39 3.4. Phòng thủ và giảm thiểu...............................................................................39 3.4.1. Nguyên tắc chung [14], [15], [16]........................................................39 3.4.2. Đánh giá hiệu quả................................................................................ 39 3.5. Bài học cho thực tế....................................................................................... 40 3.5.1. Khuyến nghị triển khai.........................................................................40 3.5.2. Giới hạn của chương [14], [15], [18], [19], [20]..................................41 3.5.3. Đạo đức và pháp lý.............................................................................. 42 3.5.4. Hướng hoàn thiện tiếp theo..................................................................42 **TÀI LIỆU THAM KHẢO...................................................................................... 43** 

2 

## **DANH MỤC BẢNG** 

## Bảng 1.1. Ánh xạ các nhóm lab với OWASP WSTG 

## **DANH MỤC CHỮ VIẾT TẮT** 

|**Chữ viết tắt**|**Thuật ngữ tiếng Anh**|**Nghĩa tiếng Việt**|
|---|---|---|
|ACL|Access Control List|Danh sách kiểm soát truy cập|
|API|Application Programming Interface|Giao diện lập trình ứng dụng|
|AST|Abstract Syntax Tree|Cây cú pháp trừu tượng|
|CDN|Content Delivery Network|Mạng phân phối nội dung|
|CI|Continuous Integration|Tích hợp liên tục|
|CORS|Cross-Origin Resource Sharing|Chia sẻ tài nguyên khác nguồn|
|CSP|Content Security Policy|Chính sách bảo mật nội dung|
|ETag|Entity Tag|Thẻ định danh phiên bản biểu diễn|
|HTTP|Hypertext Transfer Protocol|Giao thức truyền siêu văn bản|
|IdP|Identity Provider|Nhà cung cấp định danh|
|IETF|Internet Engineering Task Force|Lực lượng chuyên trách kỹ thuật Internet|



3 

|**Chữ viết tắt**|**Thuật ngữ tiếng Anh**|**Nghĩa tiếng Việt**|
|---|---|---|
|NFC|Normalization Form C|Dạng chuẩn hóa tổ hợp chuẩn tắc|
|NFD|Normalization Form D|Dạng chuẩn hóa phân rã chuẩn tắc|
|NFKC|Normalization Form KC|Dạng chuẩn hóa tổ hợp tương thích|
|NFKD|Normalization Form KD|Dạng chuẩn hóa phân rã tương thích|
|ORM|Object-Relational Mapping|Ánh xạ đối tượng – quan hệ|
|OWASP|Open Worldwide Application Security Project|Dự án bảo mật ứng dụng mở toàn cầu|
|RFC|Request for Comments|Tài liệu tiêu chuẩn/kỹ thuật của IETF|
|SOAP|Simple Object Access Protocol|Giao thức truy cập đối tượng đơn giản|
|SSRF|Server-Side Request Forgery|Giả mạo yêu cầu phía máy chủ|
|SSTI|Server-Side Template Injection|Chèn mã vào mẫu phía máy chủ|
|TLS|Transport Layer Security|Bảo mật tầng truyền tải|



4 

|**Chữ viết tắt**|**Thuật ngữ tiếng Anh**|**Nghĩa tiếng Việt**|
|---|---|---|
|URI|Uniform Resource Identifier|Định danh tài nguyên thống nhất|
|URL|Uniform Resource Locator|Định vị tài nguyên thống nhất|
|VM|Virtual Machine|Máy ảo|
|WSDL|Web Services Description Language|Ngôn ngữ mô tả dịch vụ web|
|WSTG|Web Security Testing Guide|Hướng dẫn kiểm thử bảo mật web|
|XS-Leaks|Cross-Site Leaks|Rò rỉ thông tin liên trang|



5 

## **CHƯƠNG 1. MỞ ĐẦU** 

Chương này trình bày lý do chọn đề tài, mục tiêu nghiên cứu, phạm vi thực hiện, giới hạn đạo đức, phương pháp tiếp cận và cấu trúc tổng thể của khóa luận. Nội dung được viết theo hướng phục vụ một đề tài ứng dụng có sản phẩm chính là bộ lab thực hành Dockerized, đồng thời vẫn giữ yêu cầu của một báo cáo khoa học: có vấn đề nghiên cứu rõ ràng, có phương pháp, có tiêu chí đánh giá và có giới hạn an toàn. 

## **1.1. Lý do chọn đề tài** 

Ứng dụng web hiện đại không còn là một chương trình đơn lẻ chạy sau một máy chủ HTTP đơn giản. Một hệ thống web thông dụng thường bao gồm trình duyệt, reverse proxy, CDN hoặc cache, framework phía máy chủ, cơ sở dữ liệu, hàng đợi, dịch vụ xác thực, HTTP client nội bộ và nhiều thư viện xử lý dữ liệu. Mỗi thành phần có cách diễn giải request, response, URL, header, trạng thái phiên và dữ liệu đầu vào riêng. Vì vậy, nhiều lỗ hổng web hiện đại không còn xuất hiện dưới dạng một lỗi lập trình trực tiếp như nối chuỗi SQL hoặc phản chiếu HTML chưa escape, mà xuất hiện ở khoảng lệch giữa các tầng: cache hiểu khác ứng dụng, proxy hiểu khác backend, trình duyệt không cho đọc response nhưng vẫn để lộ side effect, hoặc hai parser tạo ra hai kết quả khác nhau từ cùng một input [1], [8]. 

Trong bối cảnh đào tạo an toàn thông tin, các bài lab cơ bản về SQL injection, XSS, CSRF hoặc path traversal vẫn cần thiết, nhưng chưa đủ để giúp sinh viên hiểu những kỹ thuật web hacking chuyên sâu đang được nghiên cứu và thảo luận trong cộng đồng bảo mật. Các kỹ thuật như XS-Leaks, cache poisoning trong framework, SSRF qua redirect loop, Unicode normalization bug, HTTP/2 CONNECT tunneling hoặc parser differential đòi hỏi người học hiểu sâu hơn về giao thức, môi trường thực thi và phương pháp đo đạc. Đây cũng là các kỹ thuật khó học nếu chỉ đọc bài viết nghiên cứu, vì nhiều hiện tượng chỉ trở nên rõ ràng khi người học tự dựng môi trường, quan sát log, đo side-channel và kiểm chứng bản vá [7], [10]. 

6 

Đề tài "Xây dựng bộ lab thực hành về các kỹ thuật Web Hacking chuyên sâu" được chọn nhằm giải quyết khoảng trống này. Thay vì chỉ tổng hợp lý thuyết, đề tài hướng đến xây dựng một bộ lab có thể chạy cục bộ, tái lập được bằng Docker, có checkpoint thực hành, có cơ chế quan sát, có bản vá và có kiểm thử hồi quy. Mục tiêu không phải là tạo một bộ công cụ khai thác, mà là tạo một môi trường học tập an toàn để sinh viên hiểu vì sao lỗi xảy ra, điều kiện nào làm lỗi có thể khai thác được, cách đo bằng chứng ra sao và phòng thủ như thế nào. 

Khóa luận cũng xuất phát từ nhu cầu thực tế của học phần An Ninh Mạng Máy Tính. Một bộ lab tốt cần thỏa ba điều kiện: dễ dựng, đủ an toàn để dùng trong lớp học, và đủ trung thực về mặt kỹ thuật để không biến các hiện tượng phức tạp thành mô phỏng giả tạo. Docker Compose, trình duyệt tự động hóa, reverse proxy nội bộ và test hồi quy là các công cụ phù hợp để đạt mục tiêu đó trong điều kiện chi phí thấp [5]. 

## **1.2. Mục tiêu của đề tài** 

Mục tiêu tổng quát của đề tài là thiết kế và xây dựng một bộ lab thực hành cho mười kỹ thuật web hacking chuyên sâu, trong đó mỗi lab có khả năng tái lập cục bộ, có tài liệu hướng dẫn, có kịch bản tấn công – phòng thủ và có kiểm thử xác nhận. Bộ lab phục vụ mục tiêu giáo dục: giúp sinh viên hiểu cơ chế kỹ thuật và phương pháp phòng thủ, không khuyến khích hoặc hỗ trợ khai thác hệ thống thật. Các mục tiêu cụ thể gồm: 

1. Xây dựng khung lý thuyết chung cho các kỹ thuật web hacking chuyên sâu, bao gồm HTTP semantics, caching, redirect, Unicode normalization, proxy, HTTP/2, framework caching và side-channel phía trình duyệt. 

2. Thiết kế kiến trúc chuẩn cho từng micro-lab, gồm victim service, helper service nếu cần, observer/logging, attacker hoặc browser harness trong các lab cần đo side-channel, secure mode và test hồi quy. 

7 

3. Chuyển hóa mười kỹ thuật thành bài thực hành có checkpoint rõ ràng, trong đó người học đi từ quan sát hiện tượng, xác định điều kiện khai thác, ghi nhận bằng chứng, bật bản vá và chứng minh bản vá có hiệu lực. 

4. Xác định ranh giới đạo đức và an toàn cho toàn bộ bộ lab: chỉ chạy trong Docker network hoặc localhost, không gọi cloud/provider thật, không phát hành script quét hoặc khai thác tổng quát, và không yêu cầu sinh viên tấn công hệ thống ngoài phạm vi. 

5. Đánh giá bộ lab theo các tiêu chí: khả năng tái lập, độ trung thực kỹ thuật, độ rõ của guide, chất lượng bản vá, tính tự động hóa của test và mức độ phù hợp với phương pháp kiểm thử của OWASP Web Security Testing Guide [8], [9]. 

Hai sản phẩm đầu ra chính của đề tài là báo cáo khoa học và bộ lab Dockerized. Báo cáo trình bày nền tảng, cơ chế kỹ thuật, thiết kế lab, kết quả thực nghiệm và phòng thủ. Bộ lab cung cấp mã nguồn, Docker Compose, dữ liệu mẫu, hướng dẫn checkpoint và test. Hai sản phẩm này bổ trợ cho nhau: báo cáo giải thích "vì sao" và "dựa trên cơ sở nào", còn bộ lab chứng minh "có thể tái hiện và kiểm chứng ra sao". 

## **1.3. Đối tượng và phạm vi nghiên cứu** 

Đối tượng nghiên cứu của đề tài là các kỹ thuật web hacking chuyên sâu liên quan đến cách ứng dụng web, trình duyệt, framework, proxy và giao thức HTTP tương tác với nhau. Danh sách kỹ thuật được chọn từ tổng hợp Top 10 Web Hacking Techniques of 2025 của PortSwigger Research [10] gồm: 

1. Successful Errors: New Code Injection and SSTI Techniques. 

2. ORM Leaking More Than You Joined For. 

3. Novel SSRF Technique Involving HTTP Redirect Loops. 

4. Lost in Translation: Exploiting Unicode Normalization. 

5. SOAPwn: Pwning .NET Framework Apps Through HTTP Client Proxies and WSDL. 

6. Cross-Site ETag Length Leak. 

7. Next.js, cache, and chains: the stale elixir. 

8 

8. XSS-Leak: Leaking Cross-Origin Redirects. 

9. Playing with HTTP/2 CONNECT. 

10. Parser Differentials: When Interpretation Becomes a Vulnerability. 

Phạm vi thực hiện tập trung vào việc xây dựng môi trường học tập cục bộ. Các lab không nhằm tái hiện toàn bộ mức độ nguy hiểm của kỹ thuật ngoài đời, mà chọn phần cơ chế cốt lõi đủ để người học quan sát được nguyên nhân và hệ quả bảo mật. Ví dụ, với XS-Leaks, mục tiêu không phải là đánh cắp dữ liệu thật từ một dịch vụ đang hoạt động, mà là chứng minh rằng một attacker origin không đọc được response cross-origin nhưng vẫn có thể suy luận thông tin qua browser-observable side effects. Với SSRF redirect loop, mục tiêu không phải là quét mạng nội bộ thật, mà là dùng fake metadata service trong Docker network để minh họa rủi ro xử lý redirect và lỗi parse [5], [7]. 

Phạm vi không bao gồm: 

1. Khai thác hệ thống thật ngoài môi trường lab. 

2. Triển khai mặc định ra Internet. 

3. Sử dụng endpoint cloud/provider thật như metadata service thật, IdP thật hoặc dịch vụ thanh toán thật. 

4. Tối ưu hóa payload để vượt qua hệ thống phòng thủ thực tế. 

5. Phát triển công cụ quét, brute-force hoặc khai thác tổng quát. 

Một số kỹ thuật có điều kiện triển khai đặc biệt. SOAPwn phụ thuộc mạnh vào .NET Framework và môi trường Windows, nên trong thiết kế tổng thể có thể được tổ chức như lab lai: phần WSDL/helper có thể chạy bằng Docker, nhưng phần ứng dụng .NET Framework có thể cần Windows VM hoặc máy Windows trong phòng lab. Điều này được xem là giới hạn kỹ thuật của đề tài, không phải là mục tiêu phá vỡ nguyên tắc Dockerized cho các lab còn lại [11]. 

## **1.4. Câu hỏi nghiên cứu** 

Đề tài được định hướng bởi các câu hỏi nghiên cứu sau: 

9 

1. Làm thế nào để chuyển hóa các kỹ thuật web hacking chuyên sâu thành micro-lab có thể tái lập bằng Docker mà vẫn giữ được cơ chế kỹ thuật cốt lõi? 

2. Những thành phần nền tảng nào của HTTP, browser, proxy, cache và parser cần được giảng dạy trước để sinh viên có thể hiểu các kỹ thuật chuyên sâu? 

3. Làm thế nào để thiết kế ranh giới an toàn cho lab bảo mật sao cho sinh viên có thể thực hành đo đạc và phòng thủ mà không tạo ra công cụ có thể lạm dụng ngoài phạm vi? 

4. Với mỗi kỹ thuật, bằng chứng nào được xem là hợp lệ từ góc nhìn attacker, bằng chứng nào chỉ được dùng cho validation nội bộ, và bằng chứng nào phải bị cấm vì làm sai mô hình đe dọa? 

5. Làm thế nào để chứng minh bản vá không chỉ che giấu dấu hiệu khai thác mà thực sự loại bỏ nguyên nhân thiết kế tạo ra lỗ hổng? 

Các câu hỏi này giúp khóa luận không sa vào việc liệt kê kỹ thuật. Trọng tâm của đề tài là phương pháp thiết kế lab: xác định root cause, xác định oracle hoặc logic gap, mô hình hóa môi trường, tạo checkpoint, tách attacker evidence khỏi ground truth, và xác nhận biện pháp phòng thủ bằng kiểm thử hồi quy. 

## **1.5. Phương pháp nghiên cứu và triển khai** 

Phương pháp thực hiện của đề tài kết hợp nghiên cứu tài liệu, thiết kế hệ thống, thực nghiệm và đánh giá hồi quy. 

Thứ nhất, đề tài khảo cứu các nguồn chính: bài nghiên cứu gốc của từng kỹ thuật, tài liệu chuẩn như RFC 9110, RFC 9111, RFC 9113, Unicode Standard Annex #15, tài liệu Docker Compose, tài liệu Next.js caching và OWASP Web Security Testing Guide. Các tài liệu này được dùng để xác định khái niệm nền tảng và tránh mô tả kỹ thuật theo kinh nghiệm chủ quan [1]–[13]. 

Thứ hai, mỗi kỹ thuật được phân tích theo cùng một mẫu: vấn đề bảo mật, mô hình đe dọa, điều kiện tiền đề, cơ chế tạo oracle hoặc logic gap, thiết kế lab, bằng chứng cần thu thập, phòng thủ và test hồi quy. Mẫu phân tích thống nhất giúp việc so sánh các kỹ thuật ở chương đánh giá trở nên khả thi. 

10 

Thứ ba, mỗi lab được thiết kế như một micro-lab độc lập. Mỗi thư mục lab có cấu trúc gần giống nhau: _victim/_ , _infra/_ , _defense/_ , _tests/_ , _guide.md_ , _glossary.md_ và _setup-lab-env.md_ nếu phù hợp. Cách tổ chức này làm giảm phụ thuộc giữa các lab và giúp giảng viên có thể chọn từng lab riêng cho một buổi học. 

Thứ tư, các lab được chạy trong Docker Compose với nguyên tắc local-only. Các dịch vụ nhạy cảm được đưa vào Docker network; host chỉ expose những port cần thiết cho người học truy cập. Các hostname giả, service nội bộ và dữ liệu bí mật đều là giả lập. Điều này vừa giúp tái lập kết quả, vừa giảm nguy cơ vô tình tác động đến hệ thống thật [5]. 

Thứ năm, đề tài dùng kiểm thử tự động để xác nhận hai trạng thái: insecure mode phải tái hiện được lỗi trong phạm vi lab, secure mode phải loại bỏ hoặc làm mất oracle. Với các lab phụ thuộc trình duyệt, metadata như phiên bản Chromium, chế độ headless/headed, sample count và thời gian chạy phải được ghi lại vì chúng là một phần của điều kiện thực nghiệm. 

## **1.6. Ranh giới đạo đức và an toàn** 

Đề tài thuộc lĩnh vực web hacking, vì vậy ranh giới đạo đức phải được đặt ra từ đầu. Bộ lab chỉ được sử dụng trong môi trường lớp học, máy cá nhân hoặc hạ tầng kiểm thử do người học sở hữu. Không có phần nào của lab được thiết kế để quét, tấn công hoặc thu thập dữ liệu từ hệ thống thật. 

Các nguyên tắc an toàn chính gồm: 

1. Local-only by default: Docker Compose không cấu hình mặc định để công khai dịch vụ ra Internet [5]. 

2. Fake targets only: metadata service, identity provider, redirect target, admin endpoint và dữ liệu bí mật đều là giả lập. 

3. No real cloud/provider calls: lab không cần AWS, GCP, Azure hoặc dịch vụ bên thứ ba thật để tái hiện lỗi. 

4. No general-purpose exploit tooling: script trong repo chỉ phục vụ checkpoint và test hồi quy nội bộ. 

11 

5. Evidence separation: dữ liệu attacker nhìn thấy phải tách khỏi observer log hoặc ground truth dùng cho validation [7]. 

6. Định hướng ưu tiên phòng thủ: mỗi lab phải có phần phòng thủ, secure mode hoặc remediation note. 

Nguyên tắc thứ năm đặc biệt quan trọng với các lab về side-channel và XS-Leaks. Trong thực tế, attacker thường không đọc được response cross-origin, không có quyền xem log server và không biết ground truth. Nếu lab cho phép người học dùng trực tiếp log nội bộ làm bằng chứng tấn công, lab sẽ dạy sai mô hình bảo mật. Vì vậy, các nguồn như observer log, debug endpoint, Playwright network trace hoặc proxy access log chỉ được dùng để giảng viên kiểm chứng hoặc để giải thích sau thí nghiệm, không được dùng làm oracle chính trong checkpoint attacker [7]. 

## **1.7. Mô hình thiết kế lab** 

Mỗi lab trong đề tài được thiết kế theo mô hình "quan sát - khai thác có kiểm soát - phòng thủ - hồi quy". 

Giai đoạn quan sát giúp người học nhận ra điều kiện kỹ thuật tạo ra lỗi. Ví dụ, với ETag, sinh viên quan sát cách private route tạo validator khác nhau; với Unicode, sinh viên quan sát hai chuỗi nhìn giống nhau nhưng có biểu diễn khác nhau; với HTTP/2 CONNECT, sinh viên quan sát sự khác biệt giữa request HTTP thông thường và tunnel qua proxy. 

Giai đoạn khai thác có kiểm soát yêu cầu người học chứng minh hệ quả bảo mật trong phạm vi lab. Chứng minh phải dựa trên bằng chứng phù hợp với mô hình đe dọa. Nếu attacker không được đọc response body, bài làm không được dùng response body làm bằng chứng. Nếu lỗi nằm ở proxy/app parser mismatch, bài làm phải chỉ ra mismatch thay vì chỉ trình bày kết quả cuối cùng. 

Giai đoạn phòng thủ yêu cầu người học bật secure mode hoặc áp dụng remediation. Phòng thủ phải hướng vào root cause. Ví dụ, với XSS-Leak về redirect, nếu lỗi là redirect destination phụ thuộc private state, bản vá chính phải là làm sụp topology phụ thuộc trạng thái, không chỉ thêm một header làm giảm một số request. Với 

12 

Unicode normalization, bản vá chính là canonicalize trước khi áp dụng security logic, không chỉ lọc một vài ký tự mẫu. 

Giai đoạn hồi quy dùng test tự động hoặc checklist để chứng minh lỗi đã được xử lý. Test hồi quy cần chạy được lặp lại để hỗ trợ giảng viên chấm bài và hỗ trợ người phát triển lab bảo trì lâu dài. 

## **1.8. Liên hệ với OWASP Web Security Testing Guide** 

OWASP Web Security Testing Guide (WSTG) là một khung tham chiếu phù hợp để đặt các lab vào bối cảnh kiểm thử web có hệ thống. WSTG không chỉ liệt kê lỗ hổng, mà còn tổ chức hoạt động kiểm thử theo các nhóm như information gathering, configuration and deployment management, identity management, authentication, authorization, session management, input validation, error handling, business logic và client-side testing [8], [9]. 

Bộ lab trong đề tài có thể được ánh xạ vào WSTG như sau: 

_Bảng 1.1. Ánh xạ các nhóm lab với OWASP WSTG_ 

|**Nhóm lab**|**Liên hệ WSTG**|**Ý nghĩa trong đề tài**|
|---|---|---|
|Successful Errors, SSTI|Input Validation, Error Handling|Lỗi không chỉ nằm ở input nguy hiểm mà còn ở cách ứng dụng trả lỗi và tạo oracle.|
|ORM leak|Input Validation, Authorization, Business Logic|API lọc dữ liệu cần whitelist field và bảo vệ quan hệ dữ liệu nhạy cảm.|



13 

|**Nhóm lab**|**Liên hệ WSTG**|**Ý nghĩa trong đề tài**|
|---|---|---|
|SSRF redirect loop|Input Validation, Configuration, Business Logic|HTTP client nội bộ, redirect policy và network egress là một phần của bề mặt tấn công.|
|Unicode normalization|Input Validation, Identity Management|Security logic phải chạy trên biểu diễn canonical nhất quán.|
|ETag length leak, XS-Leak redirect|Session Management, Client-side Testing|Same-origin policy không loại bỏ mọi kênh suy luận cross-site.|
|Next.js caching|Configuration, Framework Fingerprinting, Business Logic|Framework caching và cache key là một phần của thiết kế bảo mật.|
|HTTP/2 CONNECT|Configuration, Network Infrastructure|Proxy policy phải được kiểm thử theo đặc tính HTTP/2.|
|Parser differentials|Input Validation, Business Logic|Validate và execute bằng hai parser khác nhau có thể tạo bypass.|
||||



Việc dùng WSTG làm khung tham chiếu giúp đề tài tránh trình bày các kỹ thuật như những "mẹo" rời rạc. Mỗi lab được xem như một tình huống kiểm thử có mục tiêu, dữ liệu, phạm vi, bằng chứng, rủi ro và remediation [8], [9]. 

## **1.9. Đóng góp dự kiến của khóa luận** 

Khóa luận có ba nhóm đóng góp chính. 

14 

Thứ nhất, khóa luận cung cấp một khung lý thuyết có hệ thống cho các kỹ thuật web hacking chuyên sâu. Các kỹ thuật được phân tích theo cơ chế nền tảng, không chỉ theo payload hoặc kết quả khai thác. 

Thứ hai, khóa luận xây dựng bộ lab thực hành có thể tái lập. Mỗi lab hướng đến một kỹ thuật cụ thể, có guide, checkpoint, cấu hình Docker và bản vá. Điều này giúp sinh viên học qua thực nghiệm thay vì chỉ đọc mô tả. 

Thứ ba, khóa luận đề xuất nguyên tắc thiết kế lab an toàn cho nội dung web hacking. Các nguyên tắc như local-only, fake target, observer separation, chế độ phòng thủ và regression test có thể tái sử dụng cho các môn học bảo mật khác. 

## **1.10. Cấu trúc khóa luận** 

Phần còn lại của khóa luận được tổ chức như sau: 

Chương 2 trình bày nền tảng kỹ thuật chung cho toàn bộ bộ lab, gồm HTTP semantics, caching và ETag, redirect, encoding và normalization, proxy, HTTP/2, framework caching và XS-Leaks. 

Các chương kỹ thuật tiếp theo trình bày mười lab. Mỗi chương đi theo cùng một cấu trúc: mô tả vấn đề, mô hình đe dọa, cơ chế kỹ thuật, thiết kế lab, checkpoint, phòng thủ và bài học thực tế. 

Chương đánh giá so sánh các kỹ thuật theo tiêu chí tác động bảo mật, điều kiện tiền đề, độ khó phát hiện, độ khó tái lập, độ bền của bản vá và mức độ phù hợp với giảng dạy. 

Chương kết luận tổng hợp kết quả đạt được, đóng góp của đề tài, hạn chế còn tồn tại và hướng phát triển như tự động hóa chấm bài, fuzzing, CI và mở rộng bộ lab. 

15 

## **CHƯƠNG 2. NỀN TẢNG KỸ THUẬT** 

Chương này trình bày các nền tảng kỹ thuật được sử dụng xuyên suốt bộ lab: mô hình HTTP, caching và ETag, redirect, encoding và Unicode normalization, proxy, HTTP/2, caching trong framework hiện đại và XS-Leaks. Mục tiêu của chương không phải là thay thế tài liệu chuẩn, mà là xây dựng một lớp kiến thức đủ dùng để phân tích mười kỹ thuật web hacking chuyên sâu ở các chương sau. 

## **2.1. HTTP như lớp nền của ứng dụng web** 

HTTP là giao thức ứng dụng dạng request/response, được thiết kế để truyền tải tài nguyên giữa client và server. RFC 9110 mô tả HTTP như một giao thức stateless ở tầng ứng dụng, có các khái niệm chung như resource, representation, message, field, method, status code, origin server, intermediary và cache. Tính stateless làm HTTP đơn giản và mở rộng được, nhưng ứng dụng web thực tế lại cần trạng thái người dùng. Trạng thái đó thường được ghép vào HTTP thông qua cookie, session token, authorization header, cache validator, URL parameter hoặc dữ liệu lưu phía trình duyệt [1]. 

Trong bảo mật web, cần phân biệt ít nhất bốn lớp ý nghĩa của một request: 

1. Ý nghĩa giao thức: method, target URI, header field, body, status code. 

2. Ý nghĩa định tuyến: request được proxy, cache, load balancer và backend route đến đâu. 

3. Ý nghĩa ứng dụng: request tương ứng với hành động nghiệp vụ nào. 

4. Ý nghĩa bảo mật: request có mang credential không, có vượt qua authorization không, có làm lộ state không. 

Nhiều lỗi chuyên sâu xuất hiện khi các lớp này không thống nhất. Một proxy có thể route theo Host header, backend route theo path đã decode, cache route theo cache key, còn ứng dụng kiểm tra quyền theo một biểu diễn khác. Nếu một request đi qua nhiều tầng xử lý, câu hỏi quan trọng không chỉ là "request này hợp lệ không", mà là "mỗi tầng hiểu request này như thế nào". 

16 

HTTP cũng có đặc điểm tự mô tả thông qua header field. Header như _Content-Type_ , _Cache-Control_ , _ETag_ , _Location_ , _Vary_ , _Cookie_ , _Set-Cookie_ , _Authorization_ , _Forwarded_ hoặc _Host_ không chỉ là metadata; chúng điều khiển cache, redirect, session, routing và policy. Vì vậy, một lab web hacking chuyên sâu cần buộc người học quan sát request/response đầy đủ, không chỉ nhìn UI cuối cùng [1]. 

## **2.2. Origin và same-origin policy** 

Trình duyệt áp dụng các chính sách bảo mật dựa trên khái niệm origin. Một origin thường được xác định bởi scheme, host và port. Hai URL chỉ cùng origin khi ba thành phần này giống nhau. Same-origin policy ngăn một trang ở origin này đọc nội dung nhạy cảm từ origin khác. Đây là nền tảng bảo mật của web client-side [1], [7]. Tuy nhiên, same-origin policy không có nghĩa là các origin không thể tương tác. Trình duyệt vẫn cho phép một trang tạo navigation, submit form, tải image, script, stylesheet, iframe hoặc thực hiện một số request cross-origin tùy theo loại tài nguyên và chính sách CORS. Trong nhiều trường hợp, trang attacker không đọc được body hoặc header của response cross-origin, nhưng vẫn quan sát được một số side effect như sự kiện load/error, thời gian phản hồi, thay đổi history, số lượng frame, lỗi CSP hoặc hành vi cache [7]. 

Điểm này là nền tảng của các lab XSS-Leaks. Root cause không phải lúc nào cũng là browser bug. Nhiều XS-Leaks xuất hiện vì web platform phải cho phép các website liên kết và tương tác, trong khi ứng dụng lại để trạng thái nhạy cảm ảnh hưởng đến một side effect có thể quan sát được. Ví dụ, nếu một endpoint cross-site trả status khác nhau theo dữ liệu private, attacker có thể không đọc được status trực tiếp nhưng có thể biến status thành sự kiện load/error. Nếu một redirect target phụ thuộc role, attacker có thể không đọc được response nhưng có thể suy luận target qua policy violation hoặc side-channel phù hợp. 

Khi thiết kế lab, cần tách rõ ba mức quan sát: 

1. Attacker-visible: những gì attacker page thật sự quan sát được trong trình duyệt. 

17 

2. Browser/internal validation: thông tin dùng để kiểm chứng thí nghiệm như DevTools, Playwright trace hoặc network log. 

3. Server ground truth: log nội bộ của victim, observer hoặc proxy. 

Chỉ mức thứ nhất được dùng làm bằng chứng tấn công trong checkpoint. Hai mức còn lại dùng để giảng viên xác nhận hoặc để phân tích sau thí nghiệm. 

## **2.3. HTTP caching** 

Caching là cơ chế lưu lại response để tái sử dụng cho request tương đương trong tương lai. RFC 9111 định nghĩa HTTP cache và các header điều khiển hành vi cache. Cache có thể nằm ở trình duyệt, proxy, CDN, reverse proxy hoặc framework. Mục tiêu ban đầu của cache là giảm latency và băng thông, nhưng trong bảo mật web, cache thường trở thành nguồn lỗi vì nó tái sử dụng dữ liệu trong một ngữ cảnh khác với ngữ cảnh tạo ra dữ liệu đó [2]. 

Một cache cần trả lời ba câu hỏi: 

1. Response này có được lưu không? 

2. Request hiện tại có khớp với response đã lưu không? 

3. Response đã lưu còn fresh hay cần revalidation? 

Cache key là thông tin dùng để chọn response đã lưu. Theo RFC 9111, cache key tối thiểu thường dựa trên method và target URI, nhưng có thể mở rộng bằng _Vary_ hoặc cơ chế riêng của cache. Nếu cache key thiếu thành phần phân biệt người dùng, ngôn ngữ, host, header hoặc trạng thái cần thiết, response của ngữ cảnh này có thể bị dùng cho ngữ cảnh khác. Đây là nền tảng của cache poisoning và cache deception [2]. 

Trong các lab của đề tài, caching xuất hiện ở ít nhất hai hướng. Lab Cross-Site ETag Length Leak dùng validator và cache-related metadata như một nguồn side-channel. Lab Next.js cache chain phân tích cách caching trong framework có thể làm response động bị xử lý như response cacheable trong điều kiện nhất định. Cả hai đều dạy một bài học chung: cache không chỉ là tối ưu hiệu năng, mà là một phần của boundary bảo mật [6], [7], [10]. 

18 

## **2.4. ETag và conditional request** 

ETag là một validator đại diện cho một phiên bản của resource representation. Khi server trả response có _ETag_ , client hoặc cache có thể dùng _If-None-Match_ trong request sau để hỏi server liệu representation đã thay đổi chưa. Nếu ETag còn khớp, server có thể trả _304 Not Modified_ thay vì gửi lại toàn bộ body [1], [2]. 

ETag có thể là strong validator hoặc weak validator. Strong validator yêu cầu representation giống nhau ở mức byte phù hợp cho các thao tác như range request. Weak validator chỉ thể hiện sự tương đương về mặt ngữ nghĩa trong một số ngữ cảnh. Trong cả hai trường hợp, ETag nên được thiết kế sao cho không mã hóa thông tin private không cần thiết [1]. 

Vấn đề bảo mật phát sinh khi ETag phụ thuộc vào bí mật người dùng hoặc trạng thái private. Một ứng dụng có thể vô tình sinh ETag từ toàn bộ nội dung private page, từ số lượng kết quả tìm kiếm, hoặc từ serialized object chứa dữ liệu nhạy cảm. Nếu attacker có cách đo một thuộc tính của ETag, như độ dài, sự tồn tại, hoặc hành vi revalidation, ETag có thể trở thành oracle [2], [7], [10]. 

Trong lab ETag length leak, mục tiêu không phải là dạy người học đánh cắp toàn bộ bí mật. Mục tiêu là cho thấy một metadata tưởng như vô hại có thể tạo ra side-channel khi nó phụ thuộc vào private state và được trình duyệt xử lý trong bối cảnh cross-site. Biện pháp phòng thủ phù hợp là không để validator của private resource phụ thuộc bí mật có thể quan sát, dùng _Cache-Control: no-store_ cho nội dung riêng tư, và kiểm tra lại rằng public asset caching vẫn hoạt động để tránh "vá bằng cách tắt toàn bộ cache" một cách cực đoan [2], [7]. 

## **2.5. Redirect và redirect topology** 

Redirect là cơ chế server yêu cầu client truy cập một URL khác. Trong HTTP, redirect thường được biểu diễn bằng status code 3xx và header _Location_ . Redirect có nhiều mục đích hợp lệ: chuyển HTTP sang HTTPS, chuẩn hóa URL, điều hướng sau đăng nhập, chuyển user tới trang phù hợp theo vai trò, hoặc hỗ trợ flow OAuth/OIDC [1]. 

19 

Từ góc nhìn bảo mật, redirect có hai lớp rủi ro chính. Lớp thứ nhất là open redirect: ứng dụng cho phép attacker điều khiển target và dùng domain tin cậy làm bàn đạp lừa người dùng hoặc phá chính sách. Lớp thứ hai tinh vi hơn: redirect target hoặc redirect chain phụ thuộc vào trạng thái bí mật. Ngay cả khi target không do attacker chọn, việc target khác nhau theo user state vẫn có thể làm lộ thông tin [7], [13]. 

Khái niệm redirect topology trong khóa luận chỉ cấu trúc các destination mà một endpoint có thể dẫn đến. Nếu người dùng guest được redirect tới _guest.example_ , user được redirect tới _user.example_ , admin được redirect tới _admin.example_ , topology đó đã mã hóa role vào đích đến. Same-origin policy có thể ngăn attacker đọc response ở từng domain, nhưng không nhất thiết ngăn attacker suy luận domain nào đã được điều hướng nếu có một side effect browser-observable [7]. 

Lab XSS-Leak về redirect dùng ý tưởng này để dạy root cause: private state ảnh hưởng redirect destination. Biện pháp phòng thủ phù hợp là collapse topology, tức đưa các state nhạy cảm về cùng một redirect destination public hoặc trung lập, rồi xử lý authorization sau đó ở server-side. Cookie hardening, SameSite, CSP, COOP hoặc CORP có thể là biện pháp hỗ trợ, nhưng không thay thế việc loại bỏ phân nhánh redirect phụ thuộc bí mật [7], [10]. 

Redirect cũng đóng vai trò trong SSRF. Nhiều HTTP client mặc định follow redirect. Nếu ứng dụng kiểm tra URL ban đầu nhưng không kiểm tra URL sau redirect, attacker có thể dùng redirect server để dẫn request đến internal service. Nếu response sau đó được parse theo giả định sai, lỗi parse hoặc redirect loop có thể tạo oracle cho blind SSRF. Vì vậy, redirect policy của server-side HTTP client là một phần của thiết kế bảo mật, không chỉ là chi tiết thư viện [13]. 

## **2.6. Encoding, decoding và canonicalization** 

Dữ liệu web thường đi qua nhiều bước encoding và decoding: URL percent-encoding, HTML entity, JSON escaping, form encoding, Unicode encoding, filesystem encoding và database collation. Một chuỗi có thể có nhiều biểu diễn byte 

20 

khác nhau nhưng hiển thị giống nhau hoặc được ứng dụng xem là tương đương sau một bước normalize. 

Canonicalization là quá trình đưa input về một biểu diễn chuẩn trước khi áp dụng logic bảo mật. Quy tắc quan trọng là canonicalize trước, validate sau. Nếu ứng dụng validate input ở dạng raw, sau đó decode hoặc normalize rồi mới sử dụng, attacker có thể đưa vào chuỗi vượt qua validation ban đầu nhưng mang ý nghĩa khác sau transformation [4], [12]. 

Ví dụ phổ biến là URL path. Proxy có thể kiểm tra path trước khi decode, còn app decode rồi route. Nếu một ký tự tương đương với slash sau normalization nhưng không bị proxy xem là slash, request có thể pass policy ở proxy nhưng đi đến route khác ở app. Tương tự, username có thể nhìn giống nhau nhưng khác code point; nếu uniqueness check và login lookup dùng hai biểu diễn khác nhau, identity trở nên mơ hồ. 

Trong thiết kế lab, encoding bug cần được trình bày theo pipeline. Người học phải trả lời: 

1. Input ban đầu ở dạng byte hoặc text nào? 

2. Tầng nào decode hoặc normalize? 

3. Tầng nào kiểm tra policy? 

4. Tầng nào dùng kết quả để route, lookup hoặc authorize? 

5. Hai tầng nào có diễn giải khác nhau? 

Cách hỏi này giúp sinh viên hiểu lỗi là lỗi hệ thống, không chỉ là "ký tự lạ". 

## **2.7. Unicode normalization** 

Unicode cho phép biểu diễn nhiều ngôn ngữ và hệ chữ viết, nhưng cũng tạo ra thách thức bảo mật vì nhiều chuỗi có thể tương đương về mặt hiển thị hoặc ngữ nghĩa nhưng khác biểu diễn mã. Unicode Standard Annex #15 định nghĩa các normalization forms như NFC, NFD, NFKC và NFKD. Khi chuỗi được giữ ở dạng normalized, các chuỗi tương đương có thể có biểu diễn nhị phân duy nhất hơn trong phạm vi mục tiêu của normalization [4]. 

21 

NFC thường dùng canonical decomposition rồi canonical composition. NFD dùng canonical decomposition. NFKC và NFKD xử lý thêm compatibility equivalence, nên có thể biến một số ký tự tương thích về dạng phổ thông hơn. Điều này hữu ích cho tìm kiếm, so sánh và identifier policy, nhưng cũng nguy hiểm nếu áp dụng sai thời điểm hoặc không nhất quán giữa các tầng [4]. 

Rủi ro bảo mật của Unicode normalization thường nằm ở ba nhóm: 

1. Identity confusion: hai account nhìn giống nhau nhưng hệ thống xem khác hoặc ngược lại. 

2. Policy bypass: tầng kiểm tra và tầng thực thi normalize khác nhau. 

3. Parser differential: parser hoặc thư viện xử lý Unicode khác nhau tạo cấu trúc khác nhau. 

Phòng thủ không đơn giản là cấm Unicode. Với ứng dụng phục vụ người dùng quốc tế, cấm Unicode có thể không thực tế. Biện pháp phù hợp hơn là xác định rõ loại dữ liệu. Với identifier nhạy cảm như username, role, tenant slug hoặc path segment bảo mật, ứng dụng nên canonicalize theo chính sách đã chọn, kiểm tra mixed-script/confusable nếu cần, giới hạn tập ký tự trong ngữ cảnh phù hợp, và đảm bảo mọi tầng dùng cùng biểu diễn canonical cho security logic [4], [12]. 

Lab Unicode Normalization trong đề tài dùng bối cảnh course portal để minh họa hai lớp vấn đề: lookalike username gây mơ hồ identity và proxy/app policy mismatch trong path. Bài học chính là normalize/canonicalize phải được đặt trước security decision, và tất cả thành phần tham gia decision phải thống nhất biểu diễn. 

## **2.8. Proxy và intermediary** 

Proxy là thành phần trung gian nhận request từ client và chuyển tiếp đến server khác. Trong web deployment, proxy có thể là reverse proxy, forward proxy, load balancer, CDN, API gateway hoặc service mesh sidecar. RFC 9110 xem intermediary là một phần của kiến trúc HTTP. Docker Compose cũng làm nổi bật vai trò network nội bộ: các service có thể tìm nhau bằng service name trong network và host port chỉ dùng khi truy cập từ bên ngoài [1], [5]. 

22 

Trong bảo mật, proxy vừa là điểm phòng thủ vừa là nguồn lỗi. Proxy có thể terminate TLS, normalize path, thêm header, strip header, enforce access control, cache response hoặc route theo Host. Nếu proxy và backend không thống nhất về URL, header hoặc encoding, attacker có thể khai thác khoảng lệch. Nếu forward proxy cho phép CONNECT tới đích tùy ý, nó có thể trở thành tunnel vào mạng nội bộ. Nếu reverse proxy cache response với key thiếu thành phần phân biệt, nó có thể gây cache poisoning. 

Các lab trong đề tài dùng proxy theo hai vai trò. Vai trò thứ nhất là hạ tầng mô phỏng: proxy giúp tạo fake domains, route đến service nội bộ và giữ lab local-only. Vai trò thứ hai là đối tượng học tập: proxy xuất hiện trong các lab về SSRF redirect loop, Unicode mismatch, Next.js cache, HTTP/2 CONNECT và parser differentials. Nguyên tắc thiết kế proxy trong lab gồm: 

1. Máy chủ chỉ công bố các port cần thiết; service nhạy cảm ở Docker network. 

2. Tên miền giả resolve trong network hoặc qua proxy, không yêu cầu domain thật. 

3. Policy của proxy phải được ghi rõ: route theo Host, path, header nào; có normalize không; có strip internal header không. 

4. Secure mode phải chứng minh proxy và backend thống nhất về policy [5]. 

## **2.9. HTTP/2 fundamentals** 

HTTP/2 giữ nguyên semantics của HTTP nhưng tối ưu cách biểu diễn trên connection. RFC 9113 mô tả HTTP/2 như một mapping hiệu quả hơn của HTTP semantics, cho phép field compression và nhiều trao đổi đồng thời trên cùng một connection. Khái niệm quan trọng nhất với bảo mật là stream multiplexing: nhiều request/response có thể chia sẻ một connection [3]. 

HTTP/1.1 thường cần nhiều connection để đạt concurrency và có thể làm các trao đổi bị xếp tuần tự ở tầng ứng dụng. HTTP/2 sử dụng frame, stream, multiplexing, flow control và field compression để cho phép nhiều trao đổi đồng thời trên cùng connection; cơ chế này không loại bỏ head-of-line blocking ở tầng TCP. Điều này 

23 

cải thiện hiệu năng, nhưng cũng khiến giả định cũ về "một connection tương ứng một request tuần tự" không còn đúng [3]. 

CONNECT là method dùng để thiết lập tunnel. Trong HTTP/1.1, CONNECT thường gắn với proxy HTTPS. Trong HTTP/2, CONNECT được biểu diễn trong mô hình stream. Nếu forward proxy hỗ trợ HTTP/2 CONNECT nhưng policy đích đến lỏng lẻo, attacker trong phạm vi có quyền dùng proxy có thể tunnel đến service nội bộ. Multiplexing làm việc giám sát theo connection trở nên khó hơn nếu log không theo stream và destination [1], [3]. 

Lab HTTP/2 CONNECT của đề tài nên nhấn mạnh ba ý: 

1. HTTP/2 không chỉ là HTTP/1.1 nhanh hơn; nó thay đổi mô hình connection/stream. 

2. Proxy policy phải được thiết kế theo destination và stream, không chỉ theo connection. 

3. Nếu không cần CONNECT, nên tắt hoặc giới hạn chặt bằng allowlist. 

Vì HTTP/2 và proxy có thể dễ bị biến thành công cụ tunnel thật, lab phải giữ internal services giả lập trong Docker network và không cung cấp utility quét tổng quát. 

## **2.10. Framework caching và Next.js** 

Framework hiện đại như Next.js đưa caching lên tầng ứng dụng. Caching không chỉ nằm ở browser hoặc CDN mà còn nằm trong runtime, data fetching, route rendering và build output. Tài liệu Next.js mô tả các cơ chế như route segment _revalidate_ , _fetch_ cache options, tag-based revalidation và path-based revalidation. Điều này giúp developer tối ưu hiệu năng nhưng cũng tạo thêm bề mặt cấu hình [6]. Tài liệu tham khảo trong mục này là trang “Caching (Previous Model)” của Next.js; do đó các chương thực nghiệm phải khóa phiên bản framework và đối chiếu hành vi với phiên bản được chọn cho lab [6]. 

Trong mô hình truyền thống, developer thường nghĩ "response dynamic thì không cache". Với framework, dynamic/static có thể phụ thuộc vào cách route dùng API 

24 

request-time, cách _fetch_ được gọi, giá trị _cache_ , _revalidate_ , hoặc header nội bộ. Nếu một route chứa dữ liệu user-specific nhưng bị framework hoặc proxy xem là cacheable, dữ liệu có thể bị phục vụ sai ngữ cảnh. Nếu attacker có thể ảnh hưởng cache key hoặc header nội bộ, rủi ro có thể chuyển thành cache poisoning hoặc stored response bug. 

Lab Next.js cache chain cần làm rõ hai lớp cache: 

1. Cache HTTP bên ngoài: CDN, browser, reverse proxy, _Cache-Control_ , _Vary_ . 

2. Cache framework bên trong: route rendering, data cache, revalidation, tag/path invalidation. 

Phòng thủ vì vậy cũng gồm hai lớp. Ở tầng framework, cần cấu hình route dynamic đúng, dùng _no-store_ hoặc _revalidate = 0_ cho dữ liệu riêng tư, và upgrade phiên bản khi có advisory. Ở tầng proxy/CDN, cần strip header nội bộ, cấu hình cache key đúng và không cache response có dữ liệu user-specific. Một bản vá chỉ ở proxy có thể chưa đủ nếu framework vẫn sinh response sai; ngược lại, upgrade framework nhưng để CDN cache key sai cũng chưa đủ [6]. 

## **2.11. Side-channel và oracle** 

Side-channel là kênh suy luận thông tin không dựa trên việc đọc trực tiếp dữ liệu bí mật, mà dựa trên tác dụng phụ có thể quan sát. Trong web, side-channel có thể là timing, event load/error, kích thước response gián tiếp, cache hit/miss, history length, CSP violation, số frame, connection behavior hoặc redirect side effect [7]. Oracle là một phép đo biến câu hỏi bí mật thành câu trả lời quan sát được. Trong nhiều lab, oracle chỉ trả lời nhị phân: có/không, đúng/sai, blocked/not blocked, hit/miss. Attacker có thể lặp lại oracle nhiều lần để suy luận thông tin lớn hơn. Vì vậy, khi đánh giá rủi ro, không nên xem một bit rò rỉ là vô hại nếu attacker có thể tự động hóa nhiều câu hỏi [7]. 

Một oracle tốt cho lab cần thỏa các điều kiện: 

1. Attacker thật sự quan sát được trong mô hình đe dọa. 

2. Không dựa vào debug endpoint hoặc log nội bộ. 

25 

3. Có thể đo lặp lại với noise chấp nhận được. 

4. Có ground truth riêng để validation nhưng không lộ cho attacker. 

5. Secure mode làm oracle biến mất hoặc trở về baseline. 

Các lab ETag và XSS-Leak dùng oracle rõ ràng nhất. Lab ORM leak cũng có oracle dạng boolean dựa trên số lượng kết quả hoặc response shape. Lab Successful Errors dùng error behavior như oracle. Lab SSRF redirect loop dùng error/parse behavior để biến blind SSRF thành observable. Lab parser differential dùng khác biệt AST hoặc policy decision làm oracle [7], [10]. 

## **2.12. Threat model cho bộ lab** 

Threat model là mô tả attacker có quyền gì, biết gì, không biết gì và mục tiêu là gì. Nếu không có threat model, lab dễ trở thành bài giải dựa trên thông tin mà attacker ngoài đời không có. 

Bộ lab dùng một số mẫu threat model: 

1. Attacker là người dùng web bình thường: có tài khoản thường, gửi request đến public endpoint, không có quyền đọc log server. 

2. Attacker là cross-site origin: điều khiển một trang khác domain, có thể làm trình duyệt victim gửi request có credential, nhưng không đọc được response cross-origin. 

3. Attacker điều khiển URL đầu vào: cung cấp URL cho server-side HTTP client, nhưng không điều khiển network nội bộ. 

4. Attacker điều khiển tài liệu hoặc payload parse: cung cấp input cho một parser, nhưng không có quyền sửa code. 

5. Attacker điều khiển proxy client trong lab: dùng proxy được cấu hình sai để quan sát rủi ro HTTP/2 CONNECT, nhưng chỉ trong Docker network. 

Mỗi lab phải ghi rõ threat model trước checkpoint. Ví dụ, trong lab XSS-Leak, nếu người học dùng DevTools network của victim để đọc redirect target thì đó là validation, không phải bằng chứng attacker. Trong lab SSRF, nếu người học gọi thẳng fake metadata service từ host thì đó không phải đường khai thác SSRF. Trong 

26 

lab Unicode, nếu người học sửa database thủ công để tạo trạng thái lỗi thì không còn phản ánh bug ở pipeline input. 

## **2.13. Mô hình phòng thủ chung** 

Dù mười kỹ thuật khác nhau, một số nguyên tắc phòng thủ xuất hiện lặp lại. 

Thứ nhất, giảm phụ thuộc vào dữ liệu bí mật trong các side effect có thể quan sát. Không để private state ảnh hưởng redirect target, cache validator, response cacheability, error shape hoặc URL public nếu không cần thiết. 

Thứ hai, canonicalize trước khi kiểm tra bảo mật. Dữ liệu phải được decode và normalize theo một pipeline thống nhất trước khi dùng cho authorization, routing hoặc identity [4], [12]. 

Thứ ba, dùng allowlist thay vì blocklist cho các bề mặt nguy hiểm. Filter field trong ORM, redirect destination, SSRF target, CONNECT destination, WSDL source và parser feature đều nên có allowlist rõ [12], [13]. 

Thứ tư, tách lỗi nội bộ khỏi phản hồi client. Error detail cần vào log nội bộ, không trở thành oracle cho attacker. Tuy nhiên, chỉ che lỗi chưa đủ nếu root cause vẫn còn. Thứ năm, cấu hình cache và proxy theo dữ liệu thực tế. Route chứa dữ liệu user-specific phải có cache policy rõ; proxy phải strip header nội bộ; cache key phải bao gồm các thành phần cần thiết hoặc không cache [2], [5], [6]. 

Thứ sáu, kiểm thử bản vá bằng regression. Secure mode không chỉ là cấu hình "đẹp hơn"; nó phải chứng minh lỗi không còn tái hiện trong cùng điều kiện đo. 

## **2.14. Nền tảng công cụ cho môi trường tái lập** 

Docker Compose là công cụ phù hợp để tổ chức bộ lab vì nó cho phép định nghĩa nhiều service, network và volume trong một file. Theo tài liệu Docker, Compose tạo network mặc định cho ứng dụng, service có thể tìm nhau bằng service name, và host port chỉ dùng khi truy cập từ bên ngoài network. Điều này phù hợp với yêu cầu local-only và fake internal services [5]. 

Mỗi lab nên có các thành phần tối thiểu: 

1. _victim_ : ứng dụng có lỗi hoặc có hai mode insecure/secure. 

27 

2. _infra_ : proxy, cache, redirect server hoặc helper network service. 

3. _observer_ : log hoặc metrics nếu cần, nhưng không lộ cho attacker checkpoint. 

4. _attacker_ hoặc _browser-runner_ : chỉ dùng cho lab cần cross-origin hoặc browser side effect. 

5. _tests_ : kiểm thử insecure/secure và kiểm tra cấu hình an toàn. 

6. _guide.md_ và _setup-lab-env.md_ : hướng dẫn học và hướng dẫn chạy. 

Với các lab phụ thuộc browser, môi trường cần ghi metadata trình duyệt. Browser behavior có thể thay đổi theo phiên bản Chromium, chế độ headless/headed hoặc chính sách cookie mới. Vì vậy, kết quả đo side-channel không nên được trình bày như chân lý tuyệt đối nếu không kèm metadata. 

## **2.15. Kết luận chương** 

Các kỹ thuật web hacking chuyên sâu trong đề tài không thể hiểu đầy đủ nếu chỉ nhìn ở mức payload. Chúng dựa trên cơ chế nền tảng của web: HTTP message, cache, redirect, origin policy, Unicode normalization, proxy routing, HTTP/2 stream, framework caching và side-channel. Chương này đã đặt các khái niệm đó vào một khung thống nhất để các chương kỹ thuật tiếp theo có thể tập trung vào từng lỗi cụ thể. 

Điểm chung quan trọng nhất là tính đa tầng của ứng dụng web. Mỗi request đi qua nhiều thành phần, mỗi thành phần có thể diễn giải dữ liệu khác nhau, và mỗi sự khác biệt đều có thể trở thành lỗ hổng nếu nó ảnh hưởng đến security decision hoặc tạo ra side effect quan sát được. Vì vậy, bộ lab không chỉ dạy "tấn công", mà dạy cách đặt câu hỏi đúng: ai quan sát được gì, tầng nào quyết định gì, dữ liệu được canonicalize khi nào, cache key gồm gì, redirect target phụ thuộc vào đâu, và bản vá có loại bỏ root cause hay chỉ che dấu triệu chứng. 

28 

## **CHƯƠNG 3. KỸ THUẬT SUCCESSFUL-ERRORS** 

## **3.0. Tóm tắt điều hành** 

Trong phạm vi các nguồn chuẩn và bài báo đã kiểm tra, nhãn “successful-errors” không xuất hiện như một thuật ngữ phân loại chuẩn hóa trong các chuẩn như CWE, RFC hay các bài kinh điển về oracle attack; các nguồn này mô tả hiện tượng tương ứng bằng các khái niệm như observable discrepancy, error-message leakage, timing side channel, decryption oracle, padding oracle hoặc chosen-ciphertext oracle. Vì vậy, trong chương này, “successful-errors” được dùng như tên lab/kỹ thuật của đề tài, còn phần khung học thuật được ánh xạ sang các thuật ngữ chuẩn nêu trên để tránh suy diễn ngoài bằng chứng. [1] 

Về bản chất, kỹ thuật này khai thác một predicate bảo mật bị rò rỉ qua hành vi hệ thống: hệ thống phản hồi khác nhau giữa các trường hợp “thành công” và “thất bại” theo cách mà đối tượng không được phép vẫn quan sát được. Sự khác biệt đó có thể nằm ở nội dung thông báo, mã trạng thái HTTP, URL chuyển hướng, thời gian xử lý, sự tồn tại của token khôi phục, hoặc việc một bước kiểm tra sâu hơn chỉ được thực hiện khi một điều kiện bí mật là đúng. MITRE gọi hiện tượng này là Observable Discrepancy và nhấn mạnh rằng các sai khác quan sát được là gốc của nhiều side channel; OWASP áp dụng trực tiếp ý tưởng này cho đăng nhập, quên mật khẩu và đăng ký tài khoản. [14] 

Từ góc nhìn học thuật, successful-errors có thể được xem như một họ kỹ thuật nằm trên cùng một trục với các công trình kinh điển của Bleichenbacher, Vaudenay và Manger: hệ thống không “lộ khóa” trực tiếp, nhưng “lộ” một bit hoặc một quan hệ về trạng thái nội bộ trong mỗi truy vấn, và chuỗi truy vấn thích nghi biến bit rò rỉ đó thành kênh tấn công. RFC 8017 nêu rất rõ rằng sự phân biệt lỗi bằng thông báo hoặc thời gian có thể dẫn đến chosen-ciphertext attack, và TLS 1.3 được thiết kế lại theo hướng AEAD, đồng thời bỏ RSA key transport, để tránh một lớp rủi ro kiểu này. [16] 

29 

_Ghi chú về nguồn: Trong phiên làm việc này, chi tiết nội dung đầy đủ từ các tệp người dùng tải lên không truy xuất được bằng công cụ khả dụng, nên các mô tả cụ thể về phần cứng, phần mềm, log, dữ liệu, tham số chạy và kết quả định lượng của lab gốc của đề tài đều được ghi là không xác định nếu không có nguồn chuẩn công khai tương ứng. Vì vậy, chương dưới đây là một chương luận văn hoàn chỉnh theo literature và chuẩn chính thức, đồng thời chỉ rõ mọi chỗ nào còn thiếu dữ liệu gốc của bạn._ 

## **3.1. Mô tả vấn đề và mô hình đe dọa** 

## **3.1.1. Định nghĩa vấn đề** 

Trong nghĩa chặt, vấn đề của successful-errors là: hệ thống tạo ra phản hồi khác nhau dưới các điều kiện nội bộ khác nhau, và sự khác biệt đó được một chủ thể không được ủy quyền quan sát được. MITRE định nghĩa CWE-203 là tình huống mà sản phẩm “behaves differently or sends different responses under different circumstances” theo cách có thể quan sát được bởi tác nhân trái phép; hậu quả điển hình là lộ thông tin xác thực, trạng thái thành công/thất bại của thao tác, hoặc dữ liệu ứng dụng nhạy cảm. CWE-209 bổ sung rằng thông báo lỗi có thể lộ thông tin về môi trường, người dùng hoặc dữ liệu liên quan. [14], [15] 

Trong ngữ cảnh ứng dụng web và dịch vụ API, OWASP mô tả rất cụ thể ba họ biểu hiện: đăng nhập, khôi phục mật khẩu và tạo tài khoản. Ở cả ba luồng này, nếu thông báo hoặc mã phản hồi khác nhau giữa “tài khoản tồn tại” và “tài khoản không tồn tại”, hoặc giữa “sai mật khẩu” và “tài khoản bị khóa”, thì ứng dụng đã tạo ra một discrepancy factor cho phép enumeration. OWASP còn nhấn mạnh rằng ngay cả khi thông báo HTML là “generic”, mã trạng thái HTTP hoặc URL cũng vẫn có thể làm lộ cùng thông tin đó. [18], [19], [20] 

Trong ngữ cảnh mật mã ứng dụng, cùng một mẫu tư duy xuất hiện dưới tên oracle attack. Bleichenbacher cho thấy chỉ cần một thiết bị giải mã tiết lộ liệu bản rõ sau giải mã PKCS#1 v1.5 có đúng định dạng hay không thì kẻ tấn công có thể xây dựng chosen-ciphertext attack thực dụng; Vaudenay tổng quát hóa ý tưởng đó cho CBC 

30 

padding; Manger chỉ ra RFC 8017 vẫn phải cảnh báo rất mạnh về việc không được để kẻ tấn công phân biệt các lỗi giải mã bằng thông báo hoặc timing. Nói cách khác, successful-errors không phải là một “mẹo UI”, mà là một trường hợp tổng quát của predicate leakage. [22], [23], [24], [16] 

## **3.1.2. Phạm vi của chương** 

Chương này xem successful-errors như một kỹ thuật áp dụng cho các hệ thống có giao diện black-box hoặc gray-box, nơi người tấn công không nhất thiết cần đọc mã nguồn nhưng có thể gửi truy vấn lặp lại và quan sát phản hồi. Phạm vi bao gồm ứng dụng web, API xác thực, luồng quên mật khẩu, middleware giải mã hoặc kiểm tra chữ ký, và các dịch vụ nơi trạng thái nội bộ ảnh hưởng đến thời gian/kiểu phản hồi. Phạm vi không mặc định bao gồm fault injection vật lý, power analysis hoặc EM analysis, vì các nguồn chính ở đây mô tả lỗi theo hướng discrepancy/oracle/timing chứ không yêu cầu fault model vật lý. Khi không có bằng chứng rằng lab của đề tài dùng fault injection, mục đó phải ghi là không xác định. [7] 

## **3.1.3. Tài sản cần bảo vệ** 

Tài sản bảo vệ trong mô hình này không chỉ là “mật khẩu” hay “khóa bí mật”, mà rộng hơn là mọi bí mật nhị phân hoặc nhiều giá trị mà hệ thống vô tình biến thành tín hiệu quan sát được. Ví dụ điển hình gồm: sự tồn tại của tài khoản, trạng thái khóa/vô hiệu hóa, tính hợp lệ của token khôi phục, tính hợp lệ của padding hoặc định dạng bản mã, việc một nhánh xử lý sâu hơn có được thực thi hay không, và trong các giao thức mật mã là quan hệ giữa bản mã truy vấn và tính hợp lệ của cấu trúc bản rõ sau giải mã. CWE-203 nêu rõ rằng đối tượng trái phép có thể học được “whether a particular operation was successful or not”, còn RFC 8017 cảnh báo cụ thể về việc lộ thông tin từng phần của encoded message qua error hoặc timing. [14], [16] 

Đối với ứng dụng có chức năng quên mật khẩu, tài sản còn bao gồm token reset, kênh gửi token, cơ chế vô hiệu hóa token sau sử dụng và chính bản thân khả năng xác nhận tài khoản có tồn tại hay không. OWASP coi reset password là điểm yếu 

31 

thường gặp và yêu cầu dùng thông điệp nhất quán, thời gian phản hồi nhất quán và side-channel thích hợp để liên hệ với người dùng hợp lệ. [19] 

## **3.1.4. Năng lực của đối thủ** 

Mô hình đối thủ tối thiểu tương thích với các nguồn chuẩn là một kẻ tấn công có thể gửi số lượng lớn yêu cầu hợp lệ về mặt cú pháp đến mục tiêu và quan sát đầu ra theo ít nhất một trong các kênh sau: nội dung thông báo, mã trạng thái, redirect, sự xuất hiện của side effect hợp pháp, hoặc độ trễ phản hồi. Đối thủ không cần quyền quản trị, không cần đọc cơ sở dữ liệu, và trong nhiều trường hợp không cần tài khoản hợp lệ. Các nguồn OWASP về Authentication và Forgot Password đều giả định kẻ tấn công có thể gửi yêu cầu lặp lại từ xa; các cảnh báo trong RFC 8017 cũng giả định đối thủ chỉ cần phân biệt lỗi và thời gian trong giao thức client-server. [18], [19], [16] 

Ở mức mạnh hơn, đối thủ có thể thích nghi từng truy vấn theo kết quả truy vấn trước đó. Đây chính là điểm chuyển từ “enumeration thô” sang “adaptive oracle exploitation”. Từ literature về chosen-ciphertext attack, kẻ tấn công không cần biết bản rõ mục tiêu ngay từ đầu; họ chỉ cần một oracle nói cho họ biết một thuộc tính nào đó của đầu vào đã bị biến đổi. Vì vậy tiêu chí năng lực cốt lõi là khả năng truy vấn lặp lại có phản hồi, không phải đặc quyền truy cập sâu. [25] 

## **3.1.5. Mục tiêu, tiêu chí thành công và điều gì còn không xác định** 

Mục tiêu của đối thủ có thể được chia thành ba mức. Mức một là enumeration: xác định tài khoản có tồn tại hay không, username nào hợp lệ, token nào còn hiệu lực, hay ciphertext nào rơi vào lớp “hợp lệ”. Mức hai là state inference: suy ra quan hệ về trạng thái nội bộ, ví dụ nhánh business logic nào được kích hoạt, tài khoản có bị khóa hay không, hoặc ciphertext đã vượt qua bước kiểm tra cấu trúc nào. Mức ba là secret recovery hoặc bypass: khôi phục plaintext, session secret, khóa bí mật, hoặc đạt được hành vi mà hệ thống chỉ dành cho tác nhân hợp lệ. Các mức này bám sát hệ quả mà CWE-203 và RFC 8017 mô tả. [14], [16] 

32 

Tiêu chí thành công của một thí nghiệm successful-errors vì vậy không nhất thiết phải là “chiếm tài khoản”. Một thí nghiệm đã thành công nếu chứng minh được ít nhất một predicate bảo mật có thể được phân biệt với xác suất cao hơn ngẫu nhiên thông qua đầu ra công khai của hệ thống. Nếu chapter muốn nâng tiêu chí lên thành “khai thác thành công”, các nguồn và dữ liệu của chính lab phải chỉ ra rõ chuỗi bước từ predicate leakage đến bypass/khôi phục bí mật; trong phiên này, chuỗi dữ liệu cụ thể đó từ tài liệu người dùng là không xác định. 

## **3.2. Cơ chế kỹ thuật** 

## **3.2.1. Oracle hành vi và observable discrepancy [14], [22], [23], [24]** 

Điểm chung kỹ thuật giữa các biến thể successful-errors là sự hiện diện của một oracle. Theo cách tổng hợp từ Bleichenbacher, Vaudenay, Manger và CWE-203, có thể mô hình hóa oracle như một hàm quan sát hoặc O, trong đó m là truy vấn do đối thủ tạo ra, còn đầu ra của oracle là lớp phản hồi mà hệ thống để lộ ra ngoài. Đây là một diễn giải hình thức của chương, không phải nguyên văn của nguồn; cơ sở của phép diễn giải nằm ở chỗ các nguồn đều mô tả hiện tượng “phản hồi khác nhau theo trạng thái nội bộ” như dữ kiện trung tâm của tấn công. [13] 

Với oracle nhị phân, đối thủ chỉ cần biết truy vấn thuộc lớp “đạt predicate” hay “không đạt predicate”. Trong đăng nhập web, predicate có thể là “username tồn tại”; trong quên mật khẩu, predicate có thể là “email có tài khoản”; trong PKCS#1 v1.5, predicate là “bản rõ sau giải mã có cấu trúc đúng”; trong CBC padding, predicate là “padding hợp lệ”. OWASP mô tả trường hợp web bằng generic error để tránh user enumeration; RFC 8017 mô tả trường hợp mật mã bằng yêu cầu hợp nhất lỗi và tránh timing leak. [18], [19], [16] 

## **3.2.2. Các vector side-channel quan sát được** 

Vector đơn giản nhất là nội dung thông báo. Nếu ứng dụng trả về “sai mật khẩu” cho username hợp lệ nhưng “không tồn tại tài khoản” cho username không hợp lệ, thì oracle là trực tiếp. OWASP nêu rõ đây là mẫu sai triển khai trong login, 

33 

password recovery và account creation, đồng thời yêu cầu thông điệp generic bất kể nguyên nhân lỗi là gì. [18], [19], [20] 

Vector thứ hai là mã trạng thái HTTP, URL hoặc redirect path. OWASP chỉ ra rằng giao diện có thể hiển thị cùng một nội dung lỗi cho người dùng, nhưng nếu backend trả 200 cho một trường hợp và 403 cho trường hợp khác, hoặc điều hướng sang URL khác theo trạng thái nội bộ, thông tin vẫn rò rỉ. Đây là điểm rất quan trọng trong các API hiện đại vì nhiều hệ thống “ẩn” lỗi ở tầng HTML nhưng vẫn “lộ” lỗi ở tầng máy-đọc được. [20] 

Vector thứ ba là thời gian xử lý. OWASP minh họa trực tiếp bằng quick-exit login: nếu username không tồn tại thì hàm trả lỗi ngay; nếu username tồn tại nhưng mật khẩu sai thì hệ thống còn băm và tra cứu password trước khi trả lỗi. Hai đường đi logic này tạo ra độ trễ khác nhau và trở thành time-based attack surface. RFC 8017 lặp lại đúng tinh thần này trong phần security considerations khi nói rằng đối thủ không được phân biệt lỗi bằng error message hoặc timing. [18], [16] 

Vector thứ tư là side effect hợp thức. Trong luồng forgot password, một email hoặc SMS được gửi ra ngoài là một side effect đáng giá; OWASP yêu cầu giao diện luôn trả thông điệp nhất quán và dùng side-channel phù hợp để liên hệ với người dùng hợp lệ thay vì lộ trạng thái qua response chính. Nếu hệ thống gửi side effect một cách khác biệt giữa tài khoản tồn tại và không tồn tại, hoặc nếu attacker quan sát được hòm thư/máy chủ mail trong lab, side effect trở thành tín hiệu mạnh hơn cả message timing. [19] 

## **3.2.3. Logic gap** 

Successful-errors không chỉ là “lỗi hiển thị” mà còn là logic gap giữa hai mục tiêu xung đột: tối ưu UX/hiệu năng và duy trì tính không phân biệt của trạng thái bảo mật. Quick-exit là ví dụ kinh điển của logic gap: về mặt kỹ thuật nó tối ưu hóa đường đi thất bại, nhưng về mặt an ninh nó phá vỡ tính đồng nhất giữa các trường hợp thất bại. OWASP nêu chính trường hợp này và yêu cầu đi cùng một quy trình xử lý xấp xỉ như nhau để giảm timing discrepancy. [18] 

34 

Trong hệ mật mã, logic gap xuất hiện khi tầng triển khai coi các lỗi giải mã khác nhau là “hữu ích cho debug” hoặc “vô hại vì chỉ là lỗi”, trong khi tầng mô hình an ninh xem bất kỳ tín hiệu phân biệt nào cũng có thể trở thành oracle. RFC 8017 nhấn mạnh rằng cả RSAES-OAEP lẫn RSAES-PKCS1-v1_5 đều phải tránh implementation weaknesses “related to the way errors are handled”, và riêng PKCS1-v1_5 còn khuyến nghị consolidation of error messages như một countermeasure. Đây chính là khoảng hở giữa correctness ở tầng chức năng và confidentiality ở tầng kẻ tấn công. [16] 

## **3.2.4. Primitive tấn công** 

Từ literature, có thể rút ra bốn primitive bậc thấp thường gặp. Primitive thứ nhất là class-detection: phân lớp phản hồi thành các nhóm ổn định, ví dụ {generic_fail, specific_fail, success} hoặc {valid_padding, invalid_padding}. Primitive thứ hai là adaptive refinement: thay đổi đầu vào theo phản hồi trước để làm giàu thông tin ở các vòng sau, như trong chosen-ciphertext attack. Primitive thứ ba là timing aggregation: không nhìn một truy vấn đơn lẻ mà quan sát phân bố độ trễ của nhiều truy vấn để tách hai lớp xử lý. Primitive thứ tư là cross-channel correlation: kết hợp message, HTTP code, log, redirect và side effect để tăng độ tin cậy của oracle. Các primitive này là một phép khái quát hóa từ nhiều nguồn, nhưng đều dựa trên chính các kiểu rò rỉ mà OWASP, CWE và RFC mô tả. [20] 

## **3.2.5. Quan hệ với các công trình gốc [22], [23], [24]** 

Bleichenbacher 1998 được xem là cột mốc chứng minh một oracle về tính hợp lệ của cấu trúc bản rõ có thể biến thành chosen-ciphertext attack thực dụng trên PKCS#1 v1.5. Vaudenay 2002 mở rộng cùng trực giác đó sang CBC padding, nơi phản hồi về padding hợp lệ là đủ để giải mã bản tin. Manger 2001 chỉ ra rằng ngay cả OAEP cũng đòi hỏi xử lý lỗi cực kỳ cẩn thận trong triển khai. Những kết quả này giải thích vì sao RFC 8017 dành nhiều cảnh báo cho lỗi và thời gian, và vì sao các thiết kế hiện đại ưu tiên AEAD và loại bỏ các mô hình decryption oracle cổ điển. [22], [23], [24], [16] 

35 

Trong lớp ứng dụng web, OWASP diễn đạt cùng hiện tượng bằng ngôn ngữ dễ triển khai hơn: generic messages, consistent timing, global error handler, safe compare, reset side-channel, throttling và CAPTCHA như defense-in-depth. Về mặt bản chất, đây không phải hai vấn đề tách rời. Một bên là hình thức hóa học thuật của oracle; bên kia là các quy tắc kỹ thuật để không vô tình hiện thực hóa cùng một oracle ở tầng sản phẩm. [18], [19], [20] 

## **3.2.6. Fault model** 

Trong các nguồn đã kiểm tra cho chương này, cơ chế tấn công trung tâm của successful-errors là oracle/discrepancy/side channel do phản hồi hệ thống, không phải fault injection vật lý. Vì vậy, nếu xét đúng theo bằng chứng có sẵn, fault model vật lý của kỹ thuật này là không xác định. Nếu tài liệu gốc của bạn có sử dụng induced faults, glitching hoặc memory corruption để tạo ra successful-errors thì phần đó cần được bổ sung từ log hoặc mô tả thực nghiệm của chính bạn; hiện tại chương này không được phép tự giả định sự tồn tại của thành phần đó. 

## **3.3. Thiết kế lab** 

## **3.3.1. Nguyên tắc thiết kế [18], [19], [20], [16]** 

Phần này trình bày một lab tham chiếu để khảo sát successful-errors theo literature, không khẳng định đó là đúng nguyên trạng lab bạn đã chạy. Cơ sở của thiết kế là ba yêu cầu lặp đi lặp lại trong các nguồn: phải có khả năng gửi truy vấn lặp lại, phải phân loại phản hồi trên nhiều kênh quan sát, và phải lưu riêng chi tiết lỗi ở phía server trong khi response phía client vẫn generic để so sánh trước/sau hardening. Đây là suy luận thực nghiệm trực tiếp từ OWASP Authentication, Forgot Password, Error Handling và các cảnh báo của RFC 8017. [22] 

Về mục tiêu, lab tối thiểu phải trả lời được ba câu hỏi. Thứ nhất, hệ thống có sinh ra discrepancy ở tầng nào: message, code, redirect, timing hay side effect. Thứ hai, discrepancy đó có ổn định đủ để làm oracle hay không. Thứ ba, sau khi áp dụng giảm thiểu, khoảng cách giữa các lớp phản hồi có biến mất hoặc giảm xuống mức không còn hữu ích hay không. Nếu không có số liệu gốc của triển khai thật, các 

36 

tham số định lượng như số mẫu, độ lệch chuẩn, ngưỡng phân loại hoặc p-value đều không xác định và không được bịa ra. [23] 

## **3.3.2. Kiến trúc lab tham chiếu** 

Một kiến trúc phù hợp với literature có thể gồm năm thành phần: máy phát truy vấn; reverse proxy hoặc gateway để ghi nhận mã trạng thái và redirect; ứng dụng mục tiêu với endpoint login/reset/decrypt; bộ thu thập log và metric phía server; và một bộ phân tích hậu kiểm để gom response vào các lớp phản hồi. Nếu kiểm tra giảm thiểu, kiến trúc nên có hai chế độ: trước hardening và sau hardening, với cùng một workload. Phần “trước hardening” cho phép quan sát discrepancy, còn phần “sau hardening” dùng để xác nhận generic response, constant-time-ish path và global error handling đã loại bớt tín hiệu rò rỉ. [24] 

## **3.3.3. Dữ liệu thí nghiệm** 

Tập dữ liệu đầu vào cho lab tham chiếu nên được xây theo cặp đối chứng hơn là theo kho dữ liệu lớn. Với login, cặp tối thiểu là {username tồn tại, username không tồn tại} và {mật khẩu đúng, mật khẩu sai}; với forgot password là {email tồn tại, email không tồn tại}; với oracle mật mã là {đầu vào hợp lệ về cấu trúc, đầu vào bất hợp lệ về cấu trúc}. Cách tổ chức dạng cặp này phù hợp trực tiếp với những gì OWASP và RFC 8017 mô tả: một predicate bí mật điều khiển nhánh xử lý, và nhiệm vụ của lab là phát hiện xem nhánh đó có để lộ tín hiệu ra ngoài hay không. [18], [19], [16] 

Nếu chương muốn mô tả các tài khoản mẫu, lượng token, hay số lượng ciphertext kiểm thử cụ thể của lab bạn, thì những con số đó hiện không xác định. Các nguồn chuẩn không cung cấp một cardinality phổ quát cho “đủ số mẫu”, vì độ nhiễu phụ thuộc triển khai, mạng, proxy, runtime và cơ chế cache. Do đó, luận văn chỉ nên ghi số liệu khi có log gốc hoặc notebook gốc kèm timestamp. 

## **3.3.4. Instrumentation và ngăn xếp phần mềm** 

Instrumentation tối thiểu cần lưu trữ cho mỗi truy vấn gồm: mã phản hồi, kích thước body, redirect target nếu có, timestamp đầu/cuối, thời gian xử lý quan sát 

37 

được từ phía client, và correlation ID để đối chiếu với log phía server. Ở phía server, nên lưu exception type, nhánh xử lý, thông điệp lỗi nội bộ và trạng thái gửi side effect; OWASP Error Handling nhấn mạnh rõ mô hình “generic response to client, detailed error logged on server”. Đây là điều kiện cần để vừa phân tích oracle trong môi trường nghiên cứu vừa vẫn tuân thủ nguyên tắc giảm thiểu lộ lọt trong môi trường sản xuất. [20] 

Về stack phần mềm, literature không bắt buộc framework cụ thể. OWASP đưa ví dụ cho Java Web, Spring, ASP.NET Core và ASP.NET Web API để minh họa cách gắn global error handler; do đó trong chương này phần framework của lab người dùng phải ghi là không xác định nếu chưa có mô tả từ tài liệu hoặc repository gốc. Điều có thể xác nhận từ nguồn là yêu cầu chức năng của stack: phải hỗ trợ xử lý lỗi tập trung, phải cho phép safe compare/constant-time compare ở điểm cần thiết, và phải có cơ chế rate limiting hoặc throttling trên các endpoint nhạy cảm. [18], [20] 

## **3.3.5. Điều kiện chạy và phương pháp đo** 

Điều kiện đo tối thiểu cần cố định giữa các phiên trước/sau hardening gồm: cùng endpoint, cùng payload schema, cùng tuyến mạng, cùng chính sách cache, cùng mức log, cùng dữ liệu nền, và cùng cách tính thời gian phía client. Mục tiêu không phải là loại bỏ mọi nhiễu tuyệt đối, mà là tránh làm thay đổi biến duy nhất cần quan sát. Vì OWASP đã chỉ ra rằng cùng một generic error vẫn có thể bị phân biệt qua processing time, nên nếu điều kiện chạy bị thay đổi tự do giữa các đợt đo thì kết luận về successful-errors sẽ mất giá trị kiểm chứng. [18], [20] 

Về measurement method, đối với mỗi lớp đầu vào nên thực hiện nhiều truy vấn lặp lại, sau đó so sánh ít nhất ba đại lượng: phân bố mã phản hồi, phân bố kích thước nội dung và phân bố thời gian phản hồi. Nếu chênh lệch chỉ xuất hiện ở một kênh, lab vẫn phải ghi nhận vì CWE-203 xem mọi observable discrepancy đều có thể là gốc của side channel. Nếu không có nguồn hoặc log gốc chỉ ra một ngưỡng quyết định, ngưỡng phân loại thành công phải ghi là không xác định. [14] 

38 

## **3.3.6. Checklist lặp lại** 

Checklist lặp lại của thí nghiệm nên có tối thiểu các mục sau, và mọi mục không xác thực được từ dữ liệu gốc phải ghi “không xác định”: phiên bản ứng dụng; commit hash; framework/runtime; cấu hình reverse proxy; cơ chế gửi email/SMS giả lập hay thật; bộ dữ liệu kiểm thử; số lượt truy vấn cho mỗi lớp; định nghĩa thành công; log format; và thời điểm chạy thí nghiệm. OWASP Error Handling và Forgot Password đều cho thấy rằng chỉ cần thay đổi cách xử lý lỗi hoặc side-channel là kết quả security có thể đổi bản chất, nên checklist cấu hình là bắt buộc nếu muốn chương có tính tái lập. [20], [19] 

## **3.4. Phòng thủ và giảm thiểu** 

## **3.4.1. Nguyên tắc chung [14], [15], [16]** 

Nguyên tắc nền tảng là: không để đầu ra công khai phụ thuộc một cách phân biệt vào bí mật nội bộ. OWASP gọi đây là tránh discrepancy factor; MITRE gọi đây là tránh observable discrepancy; RFC 8017 chuyển hóa nguyên tắc đó thành yêu cầu không được phân biệt lỗi bằng message hoặc timing. Về mặt thiết kế, mọi biện pháp hiệu quả đều xoay quanh một trong ba chiến lược: hợp nhất phản hồi, làm đồng nhất đường đi xử lý, hoặc thay kiến trúc sang primitive hiện đại không tạo oracle kiểu cũ. [18], [14], [16] 

## **3.4.2. Đánh giá hiệu quả** 

Biện pháp generic message là chi phí thấp nhất và gần như luôn cần làm trước, nhưng literature và hướng dẫn chính thức đều cho thấy nó không đủ nếu không đồng thời kiểm soát HTTP code, redirect và timing. Nói cách khác, generic text chỉ xử lý một vector quan sát, trong khi successful-errors thường là bài toán đa kênh. [14] 

Biện pháp đồng nhất đường đi xử lý mạnh hơn vì nó giảm nguyên nhân gốc của timing discrepancy. OWASP minh họa trực tiếp việc bỏ quick-exit ở login để cả trường hợp user không tồn tại và user tồn tại nhưng sai mật khẩu đều đi qua chuỗi xử lý tương tự. Tuy vậy, ngay cả như vậy vẫn cần đo lại sau sửa vì RFC 8017 nhắc 

39 

rằng timing leak có thể phát sinh ở nhiều tầng hơn chỉ một nhánh if/else hiển nhiên. [18], [16] 

Biện pháp global error handler đặc biệt hữu ích ở hệ thống web nhiều framework vì nó cắt đứt việc lộ stack trace, exception message, đường dẫn cài đặt và chi tiết truy vấn SQL ra phía người dùng. CWE-209 xem đây là một nguồn lộ dữ liệu nhạy cảm quan trọng; OWASP Error Handling khuyến nghị trả generic response cho client và giữ chi tiết ở server side logs. Đây là giảm thiểu tốt cho lớp “successful-errors do verbose errors”, nhưng không một mình xử lý được timing leak hay oracle ở tầng giao thức. [15], [20] 

Biện pháp rate limiting/throttling và CAPTCHA chủ yếu làm tăng chi phí khai thác ở quy mô lớn. NIST SP 800-63B yêu cầu verifier áp dụng rate limiting hiệu quả lên failed authentication attempts; trong luồng forgot password, OWASP cũng khuyên rate-limiting theo tài khoản để tránh enumeration và flooding. Dù vậy, đây là biện pháp kiềm chế, không phải xóa oracle: một predicate leak vẫn là predicate leak, chỉ là khó khai thác hơn. [21], [19] 

Ở lớp mật mã/giao thức, di trú sang OAEP, AEAD và TLS 1.3 có hiệu quả cấu trúc tốt hơn vì nó làm suy yếu hoặc loại hẳn các mẫu oracle lịch sử. RFC 8446 nêu rằng TLS 1.3 dùng toàn bộ cipher dưới dạng AEAD và không dùng RSA key transport; RFC 8017 khuyến nghị consolidation of error messages và chỉ rõ các cảnh báo an ninh quanh PKCS#1 v1.5 và xử lý lỗi OAEP. Đây là lý do vì sao giảm thiểu bền vững nhất thường là thay primitive hoặc thay protocol, không chỉ vá response text. [17], [16] 

## **3.5. Bài học cho thực tế** 

## **3.5.1. Khuyến nghị triển khai** 

Bài học quan trọng nhất là phải xem lỗi, timing và side effect như một phần của bề mặt tấn công, không phải là chi tiết vận hành thứ yếu. Khi thiết kế endpoint nhạy cảm, đặc biệt là login, password recovery, đăng ký, giải mã, xác minh token và mọi API trả trạng thái xác thực, nhóm phát triển phải tự hỏi: “Một người không được 

40 

phép có thể học được gì chỉ bằng cách thay đổi đầu vào và quan sát đầu ra không?” Cách đặt câu hỏi này bám rất sát tinh thần của CWE-203, CWE-209 và OWASP. [14], [15], [18], [19], [20] 

Khuyến nghị thứ hai là kiểm thử security nên đi theo cặp đối chứng chứ không chỉ fuzzing vô hướng. Nếu một endpoint có predicate an ninh nhị phân, hãy tạo các cặp đầu vào chỉ khác nhau ở predicate đó, sau đó so message, HTTP code, redirect, body length và timing. Đây là cách thực nghiệm hóa trực tiếp định nghĩa Observable Discrepancy và thường hiệu quả hơn việc chỉ chạy scanner lỗi chung. 

[30] 

Khuyến nghị thứ hai là kiểm thử security nên đi theo cặp đối chứng chứ không chỉ fuzzing vô hướng. Nếu một endpoint có predicate an ninh nhị phân, hãy tạo các cặp đầu vào chỉ khác nhau ở predicate đó, sau đó so message, HTTP code, redirect, body length và timing. Đây là cách thực nghiệm hóa trực tiếp định nghĩa Observable Discrepancy và thường hiệu quả hơn việc chỉ chạy scanner lỗi chung. [14] 

Khuyến nghị thứ ba là coi safe compare, global error handling và rate limiting là những điều kiện tối thiểu, không phải “nâng cao”. OWASP và NIST đều xem các biện pháp này là baseline cho xác thực hiện đại. Nếu hệ thống chưa có chúng, successful-errors không còn là rủi ro lý thuyết mà là lỗi thiết kế có thể đo và tái hiện được. [18], [20], [21] 

## **3.5.2. Giới hạn của chương [14], [15], [18], [19], [20]** 

Giới hạn lớn nhất của chương này là thiếu quyền truy xuất nội dung xác thực từ các tệp lab bạn đã tải lên trong phiên hiện tại. Vì vậy, các chi tiết vốn rất quan trọng cho chuẩn luận văn như sơ đồ triển khai thật, cấu hình máy chủ, bộ dữ liệu chạy thật, số đo thời gian thật, log thật, commit hash, phiên bản framework, và kết quả định lượng của riêng đề tài đều đang ở trạng thái không xác định. Chương này vì thế đóng vai trò một khung học thuật và kỹ thuật chặt chẽ, nhưng chưa thể thay thế hoàn toàn phần “kết quả thực nghiệm của riêng đề tài” nếu bạn không cung cấp các hiện vật gốc. 

41 

## **3.5.3. Đạo đức và pháp lý** 

Về đạo đức nghiên cứu, mọi thí nghiệm successful-errors nên được giới hạn trong môi trường được ủy quyền, vì bản thân hành vi gửi truy vấn lặp lại để suy diễn trạng thái nội bộ là hành vi có thể chuyển thành enumeration, flooding hoặc khai thác thực sự nếu thực hiện trên hệ sản xuất. Các nguồn kỹ thuật được dùng trong chương này không đưa ra một chuẩn pháp lý thống nhất theo từng quốc gia, vì vậy chương không đưa ra kết luận pháp lý cụ thể; điều có thể khẳng định là nghiên cứu loại này cần kiểm thử trong lab, staging hoặc hệ thống có sự cho phép rõ ràng. 

## **3.5.4. Hướng hoàn thiện tiếp theo** 

Để biến chương này thành một chương luận “đầy” theo đúng yêu cầu 12 trang trở lên và có giá trị thực nghiệm mạnh hơn, bước tiếp theo hợp lý nhất là nối khung học thuật ở trên với log và số đo của chính lab bạn. Khi có dữ liệu đó, chương có thể bổ sung: phân bố độ trễ trước/sau hardening, bảng confusion matrix của bộ phân lớp phản hồi, số lượng request tối thiểu để phân biệt hai lớp với độ tin cậy định trước, ảnh chụp giao diện lỗi trước/sau sửa, và mapping trực tiếp giữa từng phát hiện của lab với CWE-203 hoặc CWE-209. Phần này hiện không xác định vì chưa có hiện vật gốc được kiểm chứng trong phiên. [14], [15] 

42 

## **TÀI LIỆU THAM KHẢO** 

- [1] Fielding R., Nottingham M., Reschke J., RFC 9110: HTTP Semantics, IETF, 2022. 

- [2] Fielding R., Nottingham M., Reschke J., RFC 9111: HTTP Caching, IETF, 2022. 

- [3] Thomson M., Benfield C., RFC 9113: HTTP/2, IETF, 2022. 

- [4] Whistler K. (Editor), Unicode Standard Annex #15: Unicode Normalization Forms, Revision 57, The Unicode Consortium, 2025. 

- [5] Docker Inc., Networking in Compose, Docker Docs, 2026. 

- [6] Vercel, Caching (Previous Model), Next.js Documentation, 2026. 

- [7] XS-Leaks Wiki, Introduction, 2026. 

- [8] OWASP Foundation, OWASP Web Security Testing Guide, 2026. 

- [9] OWASP Foundation, Web Security Testing Guide v4.2 – Web Application Security Testing, 2020. 

- [10] Kettle J., Top 10 Web Hacking Techniques of 2025, PortSwigger Research, 2026. 

- [11] Bazydło P., SOAPwn: Pwning .NET Framework Applications Through HTTP Client Proxies And WSDL, watchTowr Labs, 2025. 

- [12] OWASP Foundation, Input Validation Cheat Sheet, OWASP Cheat Sheet Series, 2026. 

- [13] OWASP Foundation, Server Side Request Forgery Prevention Cheat Sheet, OWASP Cheat Sheet Series, 2026. 

- [14] MITRE, CWE-203: Observable Discrepancy. 

- [15] MITRE, CWE-209: Generation of Error Message Containing Sensitive Information. 

- [16] Moriarty, K., et al., RFC 8017: PKCS #1: RSA Cryptography Specifications Version 2.2. 

- [17] Rescorla, E., RFC 8446: The Transport Layer Security Protocol Version 1.3. 

43 

- [18] OWASP Cheat Sheet Series, Authentication Cheat Sheet. 

- [19] OWASP Cheat Sheet Series, Forgot Password Cheat Sheet. 

- [20] OWASP Cheat Sheet Series, Error Handling Cheat Sheet. 

- [21] NIST, Special Publication 800-63B. 

- [22] Bleichenbacher, D., Chosen Ciphertext Attacks Against Protocols Based on the RSA Encryption Standard PKCS #1. 

- [23] Vaudenay, S., Security Flaws Induced by CBC Padding Applications to SSL, IPSEC, WTLS.... 

- [24] Manger, J., A Chosen Ciphertext Attack on RSA Optimal Asymmetric 

Encryption Padding (OAEP) as Standardized in PKCS #1 v2.0. 

- [25] Wikipedia, Chosen-ciphertext attack. 

- [26] Wikipedia, Padding oracle attack. 

44 

