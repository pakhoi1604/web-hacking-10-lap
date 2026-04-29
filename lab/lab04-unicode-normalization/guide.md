## Ethical Use (Read First)

- Run this lab only on localhost or in a private Docker network.
- Do not expose any service from this lab to the public Internet.
- Do not test these techniques on external systems without explicit written authorization.
- Treat all flags/secrets as training data and focus on remediation after reproduction.


1. Mục tiêu lab
2. Kiến thức nền
   - Unicode code point
   - Grapheme
   - NFC/NFD/NFKC/NFKD
   - Canonicalization
   - Homoglyph / confusable characters
   - URL decoding order
3. Kiến trúc lab
4. Threat model
5. Checkpoint thực hành
   - CP1: quan sát raw string vs normalized string
   - CP2: bypass uniqueness
   - CP3: bypass ACL/path policy
   - CP4: quan sát log/proxy/app mismatch
   - CP5: bật secure mode
   - CP6: chạy regression test
6. Phòng thủ
7. Câu hỏi thảo luận