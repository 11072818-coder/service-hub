from database import SessionLocal
import models

def seed_data():
    db = SessionLocal()
    
    if db.query(models.Master).first():
        print("База даних вже містить тестові дані!")
        db.close()
        return

  
    service1 = models.ServiceType(name="Діагностика ходової", base_duration_minutes=30)
    service2 = models.ServiceType(name="Діагностика генератора та електрики", base_duration_minutes=90)
    db.add_all([service1, service2])

   
    master1 = models.Master(full_name="Олександр Петренко", specialization="Ходовик")
    master2 = models.Master(full_name="Сергій Коваленко", specialization="Автоелектрик")
    db.add_all([master1, master2])

    
    post1 = models.Post(post_type="Підйомник №1")
    post2 = models.Post(post_type="Пост автоелектрика")
    db.add_all([post1, post2])

   
    client1 = models.Client(full_name="Ярмиш Денис Євгенійович", phone="+380501112233")
    db.add(client1)
    db.commit() 

    
    car1 = models.Car(vin="MARK1102000123456", brand="TOYOTA", model="MARK II", client_id=client1.id)
    db.add(car1)

    db.commit()
    db.close()
    print("Тестові дані успішно додано до бази!")

if __name__ == "__main__":
    seed_data()