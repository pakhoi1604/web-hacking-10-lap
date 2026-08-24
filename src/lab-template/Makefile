.PHONY: up down reset test run debug evidence clean

up:            ## Dựng lab (loopback-only)
	docker compose up -d --build

down:          ## Hạ lab và xóa volume
	docker compose down -v

reset: down up ## Reset sạch trạng thái rồi dựng lại

test:          ## Chạy pytest insecure + secure (yêu cầu lab đang up)
	python -m pytest tests/ -v

run:           ## Chạy trọn vòng đời + xuất evidence/report.json
	python runner/run.py

debug:         ## Bật thêm observer để xem timeline theo request-id
	docker compose --profile debug up

evidence:      ## In báo cáo lần chạy gần nhất
	@cat evidence/report.json 2>/dev/null || echo "chưa có report — chạy 'make run'"

clean:
	rm -rf evidence/results.xml evidence/report.json __pycache__ .pytest_cache
