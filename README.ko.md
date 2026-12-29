# OMNI 한국어 안내

[웹 앱 실행](https://nanjjang.github.io/OMNI/) · [Windows 패키지](https://github.com/nanjjang/OMNI/releases/latest/download/OMNI-Windows-x64.zip) · [오프라인 HTML](https://github.com/nanjjang/OMNI/releases/latest/download/omni.html)

## 한 줄로 배송 라벨 만들기

Source에 아래 내용을 붙여넣으세요.

```csv
이름,도시,주문번호
김하늘,서울,0021
박지우,대전,0022
```

Example output에 **[0021] 김하늘 님 · 서울**을 입력해 보세요. 두 번째 행은 **[0022] 박지우 님 · 대전**으로 바뀝니다. 추론된 규칙은 직접 수정할 수 있어요. 열이 헷갈리면 Pin example + next를 눌러 두 번째 예시를 입력하세요.

- Excel ↓로 텍스트 셀을 보존한 XLSX를 저장합니다. 불러오기는 첫 번째 표시 시트만 지원하며 날짜는 일련번호일 수 있어요. 수식 포함 시 값만 붙여넣으세요.
- Export mini app은 규칙을 담은 HTML 파일을 만듭니다. 원본 표는 포함하지 않지만 규칙에 들어간 고정 문구와 열 이름은 남습니다. 공유 전 내용을 확인하세요.
- Image fit에서 이미지 용량 상한을 KiB로 지정할 수 있습니다. 필요하면 해상도가 줄어들며 애니메이션과 메타데이터는 사라집니다.

## Windows 화면 캡처

압축을 풀고 OMNI-Lens.exe를 여세요. 설치된 Windows OCR 언어를 사용합니다. 표를 캡처한 뒤 Lens가 열린 상태에서 Ctrl + Alt + O를 누르세요. 열 간격은 Gap으로 조절합니다. 인식이 틀린 부분을 직접 고치고 Copy + OMNI를 눌러 열린 웹 앱의 Source에 붙여넣으세요. 빈칸과 겹치는 열, 작은 글씨는 특히 확인하세요. 간격이나 언어를 바꾸면 편집 내용이 초기화됩니다.

Windows 실행 파일에는 코드 서명이 없습니다. 소스 빌드 방법은 [영문 안내](README.md)를 참고하세요. 데이터는 로컬에서 처리하며 프로그램이 클립보드를 지속적으로 감시하지 않습니다.
