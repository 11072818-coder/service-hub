from database import engine, Base, SessionLocal
import models

def rebuild():
    print("Очищення старої бази даних...")
    
    Base.metadata.drop_all(bind=engine)
    print("Створення нових таблиць...")
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    
  
    services = [
        models.ServiceType(name="Діагностика та ремонт ходової", base_duration_minutes=60),
        models.ServiceType(name="Електрика та генератори", base_duration_minutes=90),
        models.ServiceType(name="Шиномонтаж та балансування", base_duration_minutes=45),
        models.ServiceType(name="Комп'ютерна діагностика двигуна", base_duration_minutes=30),
        models.ServiceType(name="Заміна масла та ТО", base_duration_minutes=45),
    ]
    db.add_all(services)

    
    masters = [
        models.Master(full_name="Олександр Петренко", specialization="Ходовик"), # id 1
        models.Master(full_name="Іван Коваль", specialization="Ходовик"),        # id 2
        models.Master(full_name="Сергій Коваленко", specialization="Електрик"),  # id 3
        models.Master(full_name="Михайло Струм", specialization="Електрик"),     # id 4
        models.Master(full_name="Віталій Колісник", specialization="Шиномонтаж"),# id 5
        models.Master(full_name="Тарас Гума", specialization="Шиномонтаж"),      # id 6
        models.Master(full_name="Олег Диск", specialization="Шиномонтаж"),       # id 7
        models.Master(full_name="Андрій Моторний", specialization="Моторист"),   # id 8
        models.Master(full_name="Павло Чіп", specialization="Моторист"),         # id 9
        models.Master(full_name="Дмитро Мастило", specialization="Майстер ТО"),  # id 10
        models.Master(full_name="Євген Фільтр", specialization="Майстер ТО"),    # id 11
    ]
    db.add_all(masters)

    
    posts = [
        models.Post(post_type="Підйомник №1 (Ходова)"),      # id 1
        models.Post(post_type="Підйомник №2 (Ходова)"),      # id 2
        models.Post(post_type="Пост автоелектрика №1"),      # id 3
        models.Post(post_type="Пост автоелектрика №2"),      # id 4
        models.Post(post_type="Шиномонтажний стенд №1"),     # id 5
        models.Post(post_type="Шиномонтажний стенд №2"),     # id 6
        models.Post(post_type="Шиномонтажний стенд №3"),     # id 7
        models.Post(post_type="Пост діагностики №1"),        # id 8
        models.Post(post_type="Пост діагностики №2"),        # id 9
        models.Post(post_type="Яма для ТО №1"),              # id 10
        models.Post(post_type="Яма для ТО №2"),              # id 11
    ]
    db.add_all(posts)

    db.commit()
    db.close()
    print("Базу даних успішно оновлено! Тепер у вас повноцінний штат співробітників.")

if __name__ == "__main__":
    rebuild()